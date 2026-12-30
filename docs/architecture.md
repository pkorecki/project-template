# Architecture

The reference project is **aidrop**, a three-language marketing site with a contact form. The diagrams and tables below describe it as it runs. The template creates the same architecture, apart from the [differences](#differences-between-the-template-and-aidrop) at the end.

In short: a static Astro site sits in a private S3 bucket behind CloudFront. The contact form is the only server-side code, one Lambda function. Cloudflare provides DNS, the captcha, page statistics and incoming mail. A person runs Terraform locally; GitHub Actions only publishes the website.

## Components

```mermaid
flowchart TB
  visitor(["Visitor's browser"])
  dev(["Developer and coding agent"])
  inbox(["Private inbox"])

  subgraph github["GitHub"]
    repo["Repository<br/>pull requests, variables"]
    actions["Actions<br/>validate, deploy"]
    ghoidc["OIDC token issuer"]
  end

  subgraph cloudflare["Cloudflare"]
    dns["DNS<br/>records without proxy"]
    turnstile["Turnstile<br/>captcha"]
    analytics["Web Analytics"]
    routing["Email Routing"]
  end

  subgraph aws["AWS"]
    subgraph global["Global and us-east-1"]
      cloudfront["CloudFront<br/>distribution"]
      edge["CloudFront Function<br/>redirects, headers"]
      acm["ACM<br/>TLS certificate"]
      iam["IAM and STS<br/>roles, OIDC provider"]
    end
    subgraph region["eu-north-1"]
      site[("S3<br/>website files")]
      lambda["Lambda<br/>contact form, Function URL"]
      dynamo[("DynamoDB<br/>submissions")]
      ses["SES<br/>outgoing mail"]
      logs["CloudWatch Logs"]
      state[("S3 and DynamoDB<br/>Terraform state, lock")]
    end
  end

  visitor -->|"resolves the domain"| dns
  visitor -->|"loads pages"| cloudfront
  visitor -->|"solves the captcha"| turnstile
  visitor -->|"page statistics"| analytics
  visitor -->|"sends the form"| lambda

  cloudfront --- edge
  cloudfront --- acm
  cloudfront -->|"signed reads, OAC"| site

  lambda -->|"checks the token"| turnstile
  lambda --> ses
  lambda --> dynamo
  lambda --> logs
  ses -->|"mail to the contact address"| routing
  routing --> inbox

  dev -->|"branch, pull request"| repo
  dev -->|"terraform apply"| state
  repo --> actions
  actions -->|"requests a token"| ghoidc
  actions -->|"assumes the deploy role"| iam
  actions -->|"uploads files"| site
  actions -->|"clears the cache"| cloudfront
```

Terraform manages everything in the AWS and Cloudflare boxes, except the manual steps marked in the tables. The diagram leaves those arrows out to stay readable.

## Flows

### A visitor opens a page

```mermaid
sequenceDiagram
  autonumber
  actor V as Visitor
  participant D as Cloudflare DNS
  participant C as CloudFront
  participant F as CloudFront Function
  participant S as S3
  participant A as Cloudflare Web Analytics

  V->>D: Where is the domain?
  D-->>V: CloudFront addresses
  V->>C: GET /en/ over HTTPS
  C->>F: Viewer request
  alt Host starts with www
    F-->>V: 301 to the main domain
  else Main domain
    F-->>C: Path becomes /en/index.html
    opt Not in the cache
      C->>S: Signed request (OAC)
      S-->>C: File
    end
    C->>F: Viewer response
    F-->>C: Adds CSP, HSTS and other headers
    C-->>V: Page
    V->>A: Cookieless page view
  end
```

### A visitor sends the contact form

```mermaid
sequenceDiagram
  autonumber
  actor V as Visitor
  participant T as Cloudflare Turnstile
  participant L as Lambda Function URL
  participant S as SES
  participant R as Cloudflare Email Routing
  participant D as DynamoDB
  actor I as Private inbox

  V->>T: Solves the captcha
  T-->>V: One-time token
  V->>L: POST form and token
  L->>L: Checks fields and lengths
  L->>T: siteverify with the secret
  T-->>L: Result
  alt Invalid form or token
    L-->>V: 400 and a translated message
  else Valid
    L->>S: Sends the notification
    S->>R: Mail to the contact address
    R->>I: Forwards it
    L->>D: Stores the submission with an expiry date
    L-->>V: 200 and a translated message
  end
```

The email's Reply-To is the visitor's address, so a reply from the inbox goes to them. If sending or storing fails, the visitor sees an error and the details go to CloudWatch Logs.

### A change reaches the website

```mermaid
flowchart LR
  subgraph work["Developer and coding agent"]
    spec["Describe the change<br/>in OpenSpec"] --> code["Implement<br/>on a branch"]
  end
  code --> pr["Pull request"]
  pr --> validate["Actions: validate<br/>types, build"]
  validate --> review{"Person<br/>approves?"}
  review -->|no| code
  review -->|yes| main["Merge to main"]
  main --> preflight["Actions: deploy<br/>checks variables, builds"]
  preflight --> sts["OIDC token becomes<br/>short-lived AWS access"]
  sts --> upload["Upload to S3"]
  upload --> clear["Clear CloudFront cache"]
```

The deploy role trusts one repository and one branch. It can change files in the site bucket and clear the cache of one distribution, nothing else.

### A change reaches the infrastructure

```mermaid
flowchart LR
  tf["Edit infra/"] --> pr["Pull request<br/>and review"]
  pr --> login["Developer signs in<br/>with aws login"]
  login --> plan["terraform plan"]
  plan --> read{"Plan as<br/>expected?"}
  read -->|no| tf
  read -->|yes| apply["terraform apply"]
  apply --> cloud["AWS and Cloudflare"]
  apply --> statefile[("State in S3")]
  apply -->|"only if outputs changed"| vars["Update GitHub<br/>variables"]
```

GitHub Actions has no Terraform job and no permission to change infrastructure.

## Services

### Cloudflare

| Service | Used for | Managed by |
| --- | --- | --- |
| DNS | The zone; site records pointing at CloudFront; ACM, SES and DKIM verification records. The apex works as a CNAME through Cloudflare's flattening | Zone: manual. Records: Terraform |
| Turnstile | Captcha on the contact form, checked again in Lambda | Terraform |
| Web Analytics | Page statistics without cookies | Terraform; the site includes the script |
| Email Routing | Forwards the public contact address to a private inbox | Switched on manually; address and rule: Terraform |

The records are DNS-only (grey cloud). Traffic does not pass through Cloudflare, so its proxy features (CDN, WAF, redirect rules) are not used.

### AWS

| Service | Used for | Region |
| --- | --- | --- |
| S3 | Private bucket with the website files | eu-north-1 |
| S3 | Versioned bucket with the Terraform state | eu-north-1 |
| CloudFront | HTTPS, caching, HTTP/2 and HTTP/3; reads S3 through Origin Access Control | Global |
| CloudFront Functions | `www` redirect, folder URLs, security headers | Global |
| Certificate Manager (ACM) | TLS certificate for the domain and `www` | us-east-1, required by CloudFront |
| Lambda | Contact form, called through a Function URL | eu-north-1 |
| DynamoDB | Contact form submissions, deleted after the retention period (TTL) | eu-north-1 |
| DynamoDB | Terraform lock table | eu-north-1 |
| Simple Email Service (SES) | Sends the notification; domain signed with DKIM | eu-north-1 |
| IAM | Lambda role, deploy role, GitHub OIDC provider | Global |
| Security Token Service (STS) | Turns a GitHub token into short-lived AWS access | eu-north-1 |
| CloudWatch Logs | Lambda logs, kept for 14 days | eu-north-1 |

Terraform manages all of them. The one manual step is asking AWS for SES production access.

### GitHub

| Service | Used for |
| --- | --- |
| Repository and pull requests | Code, specs and review; nothing goes straight to `main` |
| Actions | `validate` on pull requests, `deploy` on `main`; ARM64 hosted runners |
| Actions OIDC | Identity for AWS, so no AWS keys are stored in GitHub |
| Repository variables | Deployment settings from Terraform outputs; none is secret |
| Branch protection or rulesets | Requires `validate` before merging, where the GitHub plan allows it |

## Where secrets live

| Secret | Place |
| --- | --- |
| AWS access | Short-lived: `aws login` for a person, OIDC for GitHub Actions |
| Cloudflare API token | `CLOUDFLARE_API_TOKEN` in the terminal that runs Terraform |
| Turnstile secret | Created by Terraform; stored in the Terraform state and in the Lambda environment |

The state therefore contains a secret. Keep access to its bucket as narrow as access to the AWS account.

## Differences between the template and aidrop

| Topic | aidrop | Template |
| --- | --- | --- |
| Project values | Repeated in Terraform, Lambda, site and workflow | One file, `project.config.json` |
| Terraform lock | DynamoDB table | Lock file in the state bucket |
| Terraform layout | One main file | One file per concern |
| Function URL in the CSP | Any Function URL in the region | Only this project's URL |
| Wrong AWS account | Checked by the person | Terraform stops |
| Privacy page address | Translated in each language | `/privacy/` in every language |
| Fonts | Bundled files | System fonts |
| Pull request checks | Types and build | Also Lambda and edge function tests |

[decisions.md](decisions.md) gives the reasons.

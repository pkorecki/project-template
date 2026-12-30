// CloudFront Function attached as viewer-request and viewer-response.
// - viewer-request: redirects www to the apex domain and rewrites
//   directory-style URLs to their index.html object in the private S3 origin.
// - viewer-response: adds the security headers.
//
// Terraform (the static-site module) replaces the two __TOKENS__ below. Loading a script or
// calling an API on another origin means adding it to the CSP here.
var APEX_DOMAIN = '__APEX_DOMAIN__';
var CONTACT_ORIGIN = '__CONTACT_ORIGIN__';

function buildQueryString(querystring) {
  if (!querystring) {
    return '';
  }
  var parts = [];
  var keys = Object.keys(querystring);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    var entry = querystring[key];
    if (!entry) {
      continue;
    }
    if (entry.multiValue) {
      for (var i = 0; i < entry.multiValue.length; i++) {
        var mv = entry.multiValue[i];
        parts.push(
          encodeURIComponent(key) + (mv.value ? '=' + encodeURIComponent(mv.value) : '')
        );
      }
    } else {
      parts.push(encodeURIComponent(key) + (entry.value ? '=' + encodeURIComponent(entry.value) : ''));
    }
  }
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

var SECURITY_HEADERS = {
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy':
    "default-src 'self'; script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com " +
    CONTACT_ORIGIN +
    "; frame-src https://challenges.cloudflare.com; base-uri 'self'; form-action 'self' " +
    CONTACT_ORIGIN +
    "; frame-ancestors 'none'; object-src 'none'; upgrade-insecure-requests",
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

function handleRequest(request) {
  var hostHeader = request.headers && request.headers.host ? request.headers.host.value : '';
  var host = hostHeader.toLowerCase().split(':')[0];

  if (host === 'www.' + APEX_DOMAIN) {
    var queryString = buildQueryString(request.querystring);
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: { value: 'https://' + APEX_DOMAIN + request.uri + queryString },
        'cache-control': { value: 'max-age=3600' },
      },
    };
  }

  var uri = request.uri || '/';
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (uri.indexOf('.') === -1) {
    request.uri = uri + '/index.html';
  }
  return request;
}

function handleResponse(response) {
  if (!response.headers) {
    response.headers = {};
  }
  for (var name in SECURITY_HEADERS) {
    if (Object.prototype.hasOwnProperty.call(SECURITY_HEADERS, name)) {
      response.headers[name] = { value: SECURITY_HEADERS[name] };
    }
  }
  return response;
}

function handler(event) {
  // Viewer-response events contain both request and response, so check for the
  // response first to distinguish them from viewer-request events.
  if (event && event.response) {
    return handleResponse(event.response);
  }
  if (event && event.request) {
    return handleRequest(event.request);
  }
  return event;
}

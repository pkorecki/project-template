// Add a language here when you add it to project.config.json.
// `site` holds the siteName and contactEmail of the project.
const MESSAGES = {
  pl: (site) => ({
    success: 'Dziękujemy! Zapytanie zostało przyjęte. Odpowiemy na podany adres e-mail.',
    errors: {
      validation: 'Sprawdź poprawność pól formularza: imię, e-mail i wiadomość są wymagane.',
      captcha: 'Weryfikacja bezpieczeństwa nie powiodła się. Odśwież stronę i spróbuj ponownie.',
      server: `Nie udało się przetworzyć zapytania. Napisz bezpośrednio na ${site.contactEmail}.`,
      method: 'Ta metoda HTTP nie jest obsługiwana.',
    },
    email: {
      subject: (data) => `Nowe zapytanie kontaktowe — ${data.name}`,
      body: (data) =>
        [
          `Nowe zapytanie z formularza ${site.siteName}`,
          '',
          `Imię i nazwisko: ${data.name}`,
          `Firma: ${data.company || '—'}`,
          `E-mail: ${data.email}`,
          'Język strony: polski',
          '',
          'Wiadomość:',
          data.message,
        ].join('\n'),
    },
  }),
  en: (site) => ({
    success: 'Thank you! Your enquiry has been received. We will reply to the email address provided.',
    errors: {
      validation: 'Please check the form fields: name, email and message are required.',
      captcha: 'The security verification failed. Refresh the page and try again.',
      server: `Your enquiry could not be processed. Please write directly to ${site.contactEmail}.`,
      method: 'This HTTP method is not supported.',
    },
    email: {
      subject: (data) => `New contact enquiry — ${data.name}`,
      body: (data) =>
        [
          `New enquiry from the ${site.siteName} contact form`,
          '',
          `Name: ${data.name}`,
          `Company: ${data.company || '—'}`,
          `Email: ${data.email}`,
          'Page language: English',
          '',
          'Message:',
          data.message,
        ].join('\n'),
    },
  }),
  de: (site) => ({
    success: 'Vielen Dank! Ihre Anfrage ist eingegangen. Wir antworten an die angegebene E-Mail-Adresse.',
    errors: {
      validation: 'Bitte prüfen Sie die Formularfelder: Name, E-Mail und Nachricht sind erforderlich.',
      captcha: 'Die Sicherheitsprüfung ist fehlgeschlagen. Seite aktualisieren und erneut versuchen.',
      server: `Die Anfrage konnte nicht verarbeitet werden. Bitte direkt an ${site.contactEmail} schreiben.`,
      method: 'Diese HTTP-Methode wird nicht unterstützt.',
    },
    email: {
      subject: (data) => `Neue Kontaktanfrage — ${data.name}`,
      body: (data) =>
        [
          `Neue Anfrage über das Kontaktformular von ${site.siteName}`,
          '',
          `Vor- und Nachname: ${data.name}`,
          `Unternehmen: ${data.company || '—'}`,
          `E-Mail: ${data.email}`,
          'Sprache der Seite: Deutsch',
          '',
          'Nachricht:',
          data.message,
        ].join('\n'),
    },
  }),
};

export const LOCALES = Object.keys(MESSAGES);

export function resolveLocale(value, defaultLocale) {
  return LOCALES.includes(value) ? value : defaultLocale;
}

export function getMessages(locale, site) {
  return MESSAGES[locale](site);
}

export const SITE = {
  name: 'heidelberg.run',
  url: 'https://heidelberg.run',
  email: 'heidelberg-run@mailbox.org',
  /** Heidelberg city centre, reference point for distances */
  center: [49.3988, 8.6724] as [number, number],
  goatcounter: 'https://heidelberg-run.goatcounter.com/count',
  parkrun: 'https://www.parkrun.com.de/bahnstadtpromenade/',
  repo: 'https://github.com/svengiegerich/heidelberg-run',
};

/** mailto link with a prefilled template for reporting a new event */
export function reportMailto(): string {
  const subject = 'Neue Laufveranstaltung für heidelberg.run';
  const body = [
    'Hallo Sven,',
    '',
    'ich kenne einen Lauf, der noch fehlt:',
    '',
    'Name:',
    'Datum:',
    'Ort:',
    'Distanzen:',
    'Webseite / Ausschreibung:',
    '',
    'Viele Grüße',
  ].join('\n');
  return `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function feedbackMailto(context?: string): string {
  const subject = context ? `Feedback zu ${context}` : 'Feedback zu heidelberg.run';
  return `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
}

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

/** mailto link for all feedback: errors, missing races, ideas */
export function feedbackMailto(context?: string): string {
  const subject = context ? `Feedback zu ${context}` : 'Feedback zu heidelberg.run';
  return `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
}

const ROUTE_SUBMISSION_BODY = `Hallo,

hier ist meine Lieblingsrunde, die GPX-Datei hängt an.

Name der Runde:
Start und Ziel (öffentlicher Ort, z. B. Brücke oder Bank):
Warum ich sie mag (1 bis 2 Sätze):
Tipp für unterwegs oder danach (optional):
So möchte ich genannt werden (Vorname, gern mit Verein oder Run Club):
Profilbild (optional, einfach anhängen):

Ich bin einverstanden, dass die Runde mit diesen Angaben auf heidelberg.run erscheint.

Viele Grüße
`;

/** mailto link for submitting a route, with a body to fill in */
export function routeSubmissionMailto(): string {
  return `mailto:${SITE.email}?subject=${encodeURIComponent('Neue Strecke für heidelberg.run')}&body=${encodeURIComponent(ROUTE_SUBMISSION_BODY)}`;
}

/** Button label for a group or shop link, e.g. "Instagram" */
export function linkLabel(url: string): string {
  if (/instagram\.com/.test(url)) return 'Instagram';
  if (/strava\.com/.test(url)) return 'Strava';
  if (/facebook\.com/.test(url)) return 'Facebook';
  return 'Webseite';
}

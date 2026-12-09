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

/** Button label for a group or shop link, e.g. "Instagram" */
export function linkLabel(url: string): string {
  if (/instagram\.com/.test(url)) return 'Instagram';
  if (/strava\.com/.test(url)) return 'Strava';
  if (/facebook\.com/.test(url)) return 'Facebook';
  return 'Webseite';
}

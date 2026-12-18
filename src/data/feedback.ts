/** Where users can send feedback. GitHub issues for concrete reports, LinkedIn for anything else. */
const body = [
  '**What were you trying to do?**',
  '',
  '**What happened / what is missing?**',
  '',
  '**Scenario or components involved (optional)**',
  '',
].join('\n');

export const FEEDBACK_ISSUE_URL = `https://github.com/matiasdb2/matiasdb2.github.io/issues/new?title=${encodeURIComponent('Feedback: ')}&body=${encodeURIComponent(body)}`;
export const LINKEDIN_URL = 'https://www.linkedin.com/in/matiasdb';

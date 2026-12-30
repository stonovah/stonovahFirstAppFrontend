// Where each service card links to. The content "href" field is ignored: routes are keyed by the card's key.
export const SERVICE_ROUTES = {
  GHOSTWRITING: '/publishing/ghostwriting',
  IDEA_TO_BOOK: '/publishing/idea-to-book',
  EDITING: '/publishing/editing',
  BOOK_DESIGN: '/publishing/book-design',
  EBOOK_STORE: '/publishing/store',
};

const list = (a) => a.map((v) => ({ key: v, label: v }));
// Suggestions only: the server stores whatever text is sent (80 characters at most).
const TIMELINES = list(['Within 1 month', '1 to 3 months', '3 to 6 months', '6 to 12 months', 'Flexible']);
const LENGTHS = list(['Under 20,000 words', '20,000 to 40,000 words', '40,000 to 70,000 words', '70,000 to 100,000 words', '100,000+ words']);
const TURNAROUNDS = list(['Rush (1 to 2 weeks)', 'Standard (4 weeks)', 'Relaxed (8 weeks)']);
const TRIMS = list(['5.5 × 8.5 in', '6 × 9 in (US Trade)', '5 × 8 in', 'A5', 'A4']);
const GENRES = (c) => list(c.store?.genres ?? []);

// Field types: text, email, tel, number, textarea, select, chips, multi, files.
// path: 'details' puts the value inside the details object, otherwise it is a top-level field.
const name = (label = 'Full name / author name') => ({ name: 'name', type: 'text', label, required: true, half: true, min: 2, max: 120, placeholder: 'e.g. Elena Vance' });
const email = () => ({ name: 'email', type: 'email', label: 'Email address', required: true, half: true, placeholder: 'name@example.com' });
const phone = (required) => ({ name: 'phone', type: 'tel', label: 'Phone number (with country code)', required, half: true, placeholder: '+234 803 123 4567' });
const budget = () => ({ name: 'budgetTier', type: 'chips', label: 'Budget range (optional)', options: 'budgetTiers', clearable: true });

export const SERVICE_FORMS = {
  GHOSTWRITING: {
    submitLabel: 'Submit ghostwriting brief',
    fields: [
      name(), email(), phone(true),
      { name: 'bookType', path: 'details', type: 'chips', label: 'Type of book', required: true, options: 'bookTypes' },
      { name: 'message', type: 'textarea', label: 'The idea / concept / theme', required: true, min: 20, max: 5000, rows: 6, placeholder: 'Describe your premise, target reader, personal backstory, core themes…', hint: 'Be as raw or as detailed as you like.' },
      { name: 'files', type: 'files', label: 'Optional notes, audio transcripts, or working draft' },
      { name: 'expectedLength', path: 'details', type: 'select', label: 'Expected length', options: LENGTHS, half: true },
      { name: 'timeline', type: 'select', label: 'Preferred timeline', options: TIMELINES, half: true },
      budget(),
      { name: 'responsePref', type: 'chips', label: 'How would you like us to respond?', required: true, options: 'responsePrefs', def: 'QUOTE' },
    ],
  },
  IDEA_TO_BOOK: {
    submitLabel: 'Submit idea-to-book brief',
    fields: [
      { name: 'stage', path: 'details', type: 'chips', label: 'Have you written it?', required: true, options: 'manuscriptStages' },
      name('Author name / pen name'), email(), phone(true),
      { name: 'bookTitle', type: 'text', label: 'Working book title', half: true, max: 160, placeholder: 'Or write "Untitled"' },
      { name: 'genre', path: 'details', type: 'select', label: 'Genre / category', options: GENRES, half: true },
      { name: 'wordCount', type: 'number', label: 'Estimated length (word count)', half: true, placeholder: 'e.g. 60000' },
      { name: 'files', type: 'files', label: 'Manuscript or premise deck (optional)' },
      { name: 'finishedForm', path: 'details', type: 'chips', label: 'Finished form', required: true, options: 'finishedForms' },
      { name: 'printedCopies', path: 'details', type: 'text', label: 'Printed copies wanted', half: true, max: 60, placeholder: 'e.g. 500 copies', showIf: (v) => ['HARD_COPY', 'BOTH'].includes(v.finishedForm) },
      { name: 'timeline', type: 'select', label: 'Target completion horizon', options: TIMELINES, half: true },
      budget(),
      { name: 'selectedServices', path: 'details', type: 'multi', label: 'Services required', required: true, options: 'incubationServices', def: 'ALL', hint: 'These guide your quote. Nothing is booked until you accept it.' },
      { name: 'message', type: 'textarea', label: 'Creative vision and editorial notes', max: 5000, rows: 5, placeholder: 'Your literary ambition, intended audience, any context we should know…' },
    ],
  },
  EDITING: {
    submitLabel: 'Submit manuscript for editing',
    fields: [
      { name: 'tier', path: 'details', type: 'chips', label: 'Editorial tier', required: true, options: 'editingTiers' },
      name('Author name / pen name'), email(), phone(false),
      { name: 'bookTitle', type: 'text', label: 'Book title (or provisional title)', required: true, half: true, max: 160 },
      { name: 'genre', path: 'details', type: 'select', label: 'Genre classification', options: GENRES, half: true },
      { name: 'wordCount', type: 'number', label: 'Estimated word count', required: true, half: true, placeholder: 'e.g. 65000' },
      { name: 'turnaround', path: 'details', type: 'select', label: 'Target turnaround pace', options: TURNAROUNDS, half: true },
      { name: 'files', type: 'files', label: 'Manuscript document upload', required: true },
      { name: 'message', type: 'textarea', label: 'Notes and editorial vision', max: 5000, rows: 5, placeholder: 'Critical sensitivities, tone reference authors, areas you want our editors to scrutinise…' },
    ],
  },
  BOOK_DESIGN: {
    submitLabel: 'Submit book design brief',
    fields: [
      { name: 'scope', path: 'details', type: 'chips', label: 'What would you like us to design?', required: true, options: 'designScopes' },
      { name: 'format', path: 'details', type: 'chips', label: 'Format', required: true, options: 'designFormats' },
      name('Full legal / pen name'), email(), phone(true),
      { name: 'bookTitle', type: 'text', label: 'Book title', required: true, half: true, max: 160 },
      { name: 'authorDisplayName', path: 'details', type: 'text', label: 'Author name (cover display)', half: true, max: 120 },
      { name: 'subtitle', path: 'details', type: 'text', label: 'Subtitle / series tag (optional)', max: 160 },
      { name: 'trimSize', path: 'details', type: 'select', label: 'Trim size target', options: TRIMS, half: true },
      { name: 'pageCount', path: 'details', type: 'number', label: 'Estimated page count (for spine calculation)', half: true, placeholder: 'e.g. 280' },
      { name: 'backCoverCopy', path: 'details', type: 'textarea', label: 'Back cover blurb and author bio', max: 2500, rows: 4, placeholder: 'Paste your back-cover hook, short synopsis and author bio…' },
      { name: 'message', type: 'textarea', label: 'Cover art direction and visual references', max: 5000, rows: 4, placeholder: 'Describe the mood, symbols, colour palette, typography…' },
      { name: 'files', type: 'files', label: 'Moodboards, reference art or manuscript draft (optional)' },
      { name: 'timeline', type: 'select', label: 'Target launch window', options: TIMELINES },
    ],
  },
  GENERAL: {
    submitLabel: 'Submit book details',
    fields: [
      name(), email(), phone(false),
      { name: 'message', type: 'textarea', label: 'Message and manuscript details', required: true, min: 20, max: 5000, rows: 6, placeholder: 'Tell us about your book: premise, genre, estimated word count, current stage (outline, first draft, finished manuscript) and target timeline…', hint: 'At least 50 words recommended.' },
    ],
  },
};
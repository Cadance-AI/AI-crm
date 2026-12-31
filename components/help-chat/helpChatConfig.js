// The bubble shows only inside the CRM. Listed by hand rather than "everything that
// isn't public", so a new customer-facing page (payment, contract, booking) can never
// show staff help by accident.
const CRM_ROUTES = [
  '/dashboard',
  '/inbox',
  '/leads',
  '/calendar',
  '/marketing',
  '/reports',
  '/ai-automation',
  '/dynamic-list',
  '/workflow',
  '/settings',
  '/gift-certificates',
]

const isUnder = (path, route) => path === route || path.startsWith(`${route}/`)

export function isCrmPage(pathname) {
  return Boolean(pathname) && CRM_ROUTES.some((route) => isUnder(pathname, route))
}

// Pages an answer can link to. A page the API names that isn't here gets no button.
const PAGE_LABELS = {
  '/dashboard': 'Dashboard',
  '/inbox': 'Inbox',
  '/inbox/all-messages': 'Inbox',
  '/inbox/human-queue': 'Call Center',
  '/leads': 'Leads',
  '/calendar': 'Calendar',
  '/calendar/group-classes': 'Group Classes',
  '/marketing/form-builder': 'Form Builder',
  '/marketing/campaigns': 'Campaigns',
  '/marketing/email-builder': 'Email Builder',
  '/marketing/text-email': 'Text Email',
  '/marketing/unsubscribed': 'Unsubscribed',
  '/marketing/sms-builder': 'SMS Builder',
  '/reports': 'Reports',
  '/reports/teacher-commissions': "Teacher's Commissions",
  '/reports/callbacks': 'Callback Report',
  '/ai-automation/make-calls': 'Make Calls',
  '/ai-automation/ai-calling': 'AI Calling',
  '/ai-automation/ai-calling-data': 'AI Calls Data',
  '/ai-automation/ai-messaging': 'AI Messaging',
  '/ai-automation/followup-settings': 'Follow-up Settings',
  '/ai-automation/workflows': 'Workflows',
  '/ai-automation/dynamic-lists': 'Dynamic Lists',
  '/ai-automation/lead-statuses': 'Stages & Lifecycle',
  '/ai-automation/training': 'Training',
  '/settings/studio': 'Studio settings',
  '/settings/notifications': 'Notifications',
  '/settings/users-roles': 'Users & Roles',
  '/settings/users-roles/users': 'Users',
  '/settings/users-roles/roles': 'Roles & Permissions',
  '/settings/users-roles/teachers': 'Teachers',
  '/settings/users-roles/customers': 'Customers',
  '/settings/curriculum': 'Curriculum',
  '/settings/goals': 'Goals',
  '/settings/documents': 'Document Library',
  '/settings/setup': 'Setup',
  '/settings/integrations': 'Integrations',
  '/settings/billing': 'Billing',
  '/settings/activity-log': 'Activity Log',
  '/gift-certificates': 'Gift Certificates',
}

export function helpPageLabel(path) {
  return PAGE_LABELS[path] || null
}

// The most specific route wins, so list order doesn't matter.
const SUGGESTIONS = {
  '/dashboard': ['What do the numbers on the dashboard mean?', 'How do I set monthly goals?', 'How do I see who owes money?'],
  '/inbox': ['How do I send a text to a group?', 'Why is the AI not replying to someone?', 'How do I schedule a message?'],
  '/inbox/human-queue': ['How do I go online to take calls?', 'Why did a caller get a callback?', 'How do I handle a callback?'],
  '/leads': ['How do I add a new lead?', 'How do I import a list of leads?', 'How do I convert a lead to a customer?'],
  '/calendar': ['How do I book a private lesson?', 'How do I reschedule a lesson?', 'What is the difference between cancelled and no-show?'],
  '/calendar/group-classes': ['How do I create a weekly group class?', 'How do I cancel one class session?', 'How do I put classes on my website?'],
  '/marketing': ['How do I set up email and texting?', 'How do I create an SMS template?', 'How do I add a lead form to my website?'],
  '/reports': ['Which report should I use for teacher pay?', 'How do I export a report?', 'Why are sales and cash collected different?'],
  '/ai-automation': ['How do I set up AI calling?', 'How do I set up AI texting?', 'How do I create a workflow?'],
  '/ai-automation/ai-calling': ['How do I set up AI calling from start to finish?', 'How do I set up the phone menu?', 'How do I test the AI before customers hear it?'],
  '/ai-automation/ai-messaging': ['How do I set up the AI that answers texts?', 'How do I teach the AI our prices?', 'Why is the AI not replying?'],
  '/ai-automation/workflows': ['How do I create a workflow?', 'How do wait steps work?', "Why didn't someone get a workflow message?"],
  '/settings': ['How do I connect our phone number?', 'How do I invite a staff member?', 'How do I create a lesson package?'],
  '/settings/users-roles/customers': ['How do I enroll a student in a package?', 'How do I refund a payment?', 'How do I see how many lessons are left?'],
  '/settings/users-roles': ['How do I invite a staff member?', 'How do I change what a role can do?', 'How do I make a teacher bookable?'],
  '/settings/integrations': ['How do I connect Stripe?', 'How do I pair a card reader?', 'How do I connect Clover?'],
  '/gift-certificates': ['How do I sell a gift certificate?', 'How do I redeem a gift certificate?', 'How do I void a gift certificate?'],
}

export function helpSuggestions(pathname) {
  const route = Object.keys(SUGGESTIONS)
    .filter((key) => isUnder(pathname || '', key))
    .sort((a, b) => b.length - a.length)[0]
  return SUGGESTIONS[route] || SUGGESTIONS['/dashboard']
}

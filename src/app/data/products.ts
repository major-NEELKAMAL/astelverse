/** Products shown on the home page. Add one here when a product launches. */
export interface Product {
  name: string;
  /** Icon in the coloured badge: a name from icon.component.ts. */
  icon: string;
  /** Brand colour for the badge, link and hover border. */
  color: string;
  /** A full https:// address opens in a new tab; a path like /shell-agent stays on this site. */
  url: string;
  /** Link text at the bottom of the card. */
  linkText: string;
  description: string;
}

export const PRODUCTS: Product[] = [
  {
    name: 'Royawl',
    icon: 'crown',
    color: '#6366F1',
    url: 'https://www.royawl.com',
    linkText: 'royawl.com',
    description: 'A private social network for distinguished people, plus Royawl Proxy VPN for secure, no-logs browsing.',
  },
  {
    name: 'Risegap',
    icon: 'briefcase',
    color: '#6B8E80',
    url: 'https://www.risegap.com',
    linkText: 'risegap.com',
    description: 'Jobs for career returners. People who took a career break meet employers who value their experience.',
  },
  {
    name: 'Jagruk Janta',
    icon: 'megaphone',
    color: '#7B2FF7',
    url: 'https://www.jagrukjanta.com',
    linkText: 'jagrukjanta.com',
    description: 'Citizens report civic problems like potholes, garbage and water logging, vote on them and track them until they are fixed, with quick medical help in an emergency.',
  },
  {
    name: 'Image & Video Tools',
    icon: 'image',
    color: '#C2703D',
    url: 'https://www.image-picture.com',
    linkText: 'image-picture.com',
    description: 'Free online tools for images, pictures and videos: crop, resize to 20 KB / 50 KB / 100 KB, watermark, convert, combine images or turn them into a PDF, and cut or merge videos. Plus text compare and developer tools.',
  },
  {
    name: 'Car AI Mechanic',
    icon: 'wrench',
    color: '#2F7DA8',
    url: 'https://www.caraimechanic.com',
    linkText: 'caraimechanic.com',
    description: "Coming soon. Mechanic-reviewed car care guides for your exact model, with a route to a verified mechanic when a job isn't right for home.",
  },
  {
    name: 'Shell Agent',
    icon: 'terminal',
    color: '#15803D',
    url: '/shell-agent',
    linkText: 'Get Shell Agent',
    description: 'An AI assistant for your Linux terminal that also writes code. Ask by typing or speaking: it writes and fixes code across your project, runs commands and manages files, and changes nothing until you approve.',
  },
];

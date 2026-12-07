/**
 * SEO utility for managing document metadata
 */

/**
 * Set the document title
 * 
 * @param title - Page title
 * @param siteName - Site name
 */
export function setTitle(title: string, siteName: string = 'SupplyChef'): void {
  document.title = title ? `${title} | ${siteName}` : siteName;
}

/**
 * Set a meta tag
 * 
 * @param name - Meta name
 * @param content - Meta content
 */
export function setMeta(name: string, content: string): void {
  // Find existing meta tag
  let meta = document.querySelector(`meta[name="${name}"]`);
  
  // Create meta tag if it doesn't exist
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', name);
    document.head.appendChild(meta);
  }
  
  // Set content
  meta.setAttribute('content', content);
}

/**
 * Set Open Graph meta tags
 * 
 * @param data - Open Graph data
 */
export function setOpenGraph(data: {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: string;
  siteName?: string;
}): void {
  if (data.title) {
    setMeta('og:title', data.title);
  }
  
  if (data.description) {
    setMeta('og:description', data.description);
  }
  
  if (data.image) {
    setMeta('og:image', data.image);
  }
  
  if (data.url) {
    setMeta('og:url', data.url);
  }
  
  if (data.type) {
    setMeta('og:type', data.type);
  }
  
  if (data.siteName) {
    setMeta('og:site_name', data.siteName);
  }
}

/**
 * Set Twitter meta tags
 * 
 * @param data - Twitter data
 */
export function setTwitter(data: {
  title?: string;
  description?: string;
  image?: string;
  card?: 'summary' | 'summary_large_image' | 'app' | 'player';
  site?: string;
  creator?: string;
}): void {
  if (data.card) {
    setMeta('twitter:card', data.card);
  }
  
  if (data.title) {
    setMeta('twitter:title', data.title);
  }
  
  if (data.description) {
    setMeta('twitter:description', data.description);
  }
  
  if (data.image) {
    setMeta('twitter:image', data.image);
  }
  
  if (data.site) {
    setMeta('twitter:site', data.site);
  }
  
  if (data.creator) {
    setMeta('twitter:creator', data.creator);
  }
}

/**
 * Set canonical URL
 * 
 * @param url - Canonical URL
 */
export function setCanonical(url: string): void {
  // Find existing canonical link
  let link = document.querySelector('link[rel="canonical"]');
  
  // Create canonical link if it doesn't exist
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  
  // Set href
  link.setAttribute('href', url);
}

/**
 * Set all SEO metadata
 * 
 * @param data - SEO data
 */
export function setSeo(data: {
  title?: string;
  description?: string;
  keywords?: string[];
  image?: string;
  url?: string;
  type?: string;
  siteName?: string;
  twitterCard?: 'summary' | 'summary_large_image' | 'app' | 'player';
  twitterSite?: string;
  twitterCreator?: string;
}): void {
  if (data.title) {
    setTitle(data.title, data.siteName);
  }
  
  if (data.description) {
    setMeta('description', data.description);
  }
  
  if (data.keywords && data.keywords.length > 0) {
    setMeta('keywords', data.keywords.join(', '));
  }
  
  if (data.url) {
    setCanonical(data.url);
  }
  
  // Set Open Graph tags
  setOpenGraph({
    title: data.title,
    description: data.description,
    image: data.image,
    url: data.url,
    type: data.type,
    siteName: data.siteName
  });
  
  // Set Twitter tags
  setTwitter({
    title: data.title,
    description: data.description,
    image: data.image,
    card: data.twitterCard,
    site: data.twitterSite,
    creator: data.twitterCreator
  });
}

export default {
  setTitle,
  setMeta,
  setOpenGraph,
  setTwitter,
  setCanonical,
  setSeo
};
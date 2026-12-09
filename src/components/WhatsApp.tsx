export default function WhatsApp() {
  const href = 'https://wa.me/2349035206681?text=' + encodeURIComponent('Hello Deedee Gifts, I need help with a gift order.');
  return (
    <a className="wa" href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp">
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11 19.900L3 29l6.300-1.900A13 13 0 1 0 16 3z" fill="#fff"/><path d="M12 10.500c.4-.5 1-.5 1.300.1l1 2.200c.1.300 0 .6-.2.800l-.6.700c.9 1.700 2.200 3 4 3.800l.8-.8c.2-.2.500-.3.800-.1l2.100 1c.5.300.6.800.2 1.300-.8 1-1.800 1.400-3 1.200-3.900-.7-7-3.700-7.800-7.600-.2-1 .1-1.900.9-2.600z" fill="#25d366"/></svg>
      <span>Chat with us</span>
    </a>
  );
}

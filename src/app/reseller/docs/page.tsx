import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Reseller API · Deedee Gifts', description: 'Connect your store to Deedee Gifts: list gifts at your wholesale price and place orders paid from your wallet.' };

const BASE = 'https://www.deedeegifts.store/api/v1';
const Code = ({ children }: { children: string }) => <pre className="code"><code>{children}</code></pre>;

export default function Docs() {
  return (
    <main className="wrap page docs">
      <p className="crumb"><Link href="/reseller">← Reseller dashboard</Link></p>
      <h1>Reseller API</h1>
      <p className="sub">List our gifts at your wholesale price and place orders from your own website, app or bot. Orders are paid from your prepaid wallet and delivered by us.</p>

      <nav className="toc box"><b>On this page</b><a href="#start">Getting started</a><a href="#auth">Authentication</a><a href="#products">List gifts</a><a href="#order">Place an order</a><a href="#status">Order status</a><a href="#balance">Wallet balance</a><a href="#errors">Errors</a></nav>

      <section id="start"><h2>Getting started</h2>
        <ol><li><Link href="/reseller">Apply</Link> and wait for approval.</li><li>Top up your wallet by bank transfer from the dashboard.</li><li>Create an API key in the dashboard. It is shown once, so save it somewhere safe.</li><li>Call the endpoints below. Every request goes to <code>{BASE}</code>.</li></ol>
        <p className="note">No website or developer? You don't need the API: use <b>Order for my customer</b> in your <Link href="/reseller">dashboard</Link> to place wallet orders by hand.</p>
        <p>All amounts are in Nigerian naira (NGN). Your price is the retail price minus your discount; the delivery fee is charged in full.</p>
      </section>

      <section id="auth"><h2>Authentication</h2>
        <p>Send your key in the <code>Authorization</code> header on every request. Never put it in a web page or mobile app that customers can see; call the API from your server.</p>
        <Code>{`Authorization: Bearer dg_live_YOUR_KEY`}</Code>
      </section>

      <section id="products"><h2>List gifts</h2>
        <p><span className="verb get">GET</span> <code>/products</code> · optional filters: <code>?category=flowers</code>, <code>?q=rose</code>, <code>?same_day=true</code></p>
        <Code>{`curl ${BASE}/products \\
  -H "Authorization: Bearer dg_live_YOUR_KEY"`}</Code>
        <Code>{`{
  "data": [{
    "id": "8b1c...", "name": "Artificial Flower With Light", "category": "flowers",
    "retail_price": 35000, "your_price": 29750, "delivery_fee": 1000, "currency": "NGN",
    "same_day": false, "delivery_time": "2-10 days",
    "images": ["https://www.deedeegifts.store/api/img/..."], "url": "https://www.deedeegifts.store/gift/8b1c..."
  }],
  "count": 1, "your_discount_percent": 15
}`}</Code>
        <p>One gift: <span className="verb get">GET</span> <code>/products/&#123;id&#125;</code></p>
      </section>

      <section id="order"><h2>Place an order</h2>
        <p><span className="verb post">POST</span> <code>/orders</code> · the total (your price × quantity + delivery) is taken from your wallet straight away and the order goes to our team to prepare.</p>
        <p>Always send a unique <code>reference</code> (your own order id). If you retry with the same reference you get the same order back and are never charged twice.</p>
        <Code>{`curl -X POST ${BASE}/orders \\
  -H "Authorization: Bearer dg_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "product_id": "8b1c...",
    "quantity": 1,
    "reference": "MYSHOP-1042",
    "sender_name": "Tobi",
    "love_note": "Happy birthday, Mum!",
    "deliver_on": "2026-12-24",
    "delivery_notes": "Call on arrival",
    "recipient": {
      "name": "Grace Okafor", "phone": "08031234567",
      "street": "12 Ring Road", "apartment": "Flat 4",
      "city": "Benin City", "state": "Edo", "country": "NG"
    }
  }'`}</Code>
        <p>Required: <code>product_id</code>, <code>recipient.name</code>, <code>recipient.phone</code>, <code>recipient.street</code>, <code>recipient.city</code>, <code>recipient.country</code> (a 2-letter code like <code>NG</code> or a country name). Everything else is optional. If a gift has <code>"choose_design": true</code>, you can send <code>"design"</code>: the number from its <code>designs</code> list (1, 2, 3...), and we send exactly that one. Leave it out for the default. You can also send <code>"anonymous": true</code> (we will not tell the recipient who sent it) and <code>"time_slot"</code>: <code>"morning"</code>, <code>"afternoon"</code> or <code>"evening"</code>. If it has <code>sizes</code>, send <code>"size"</code> too (the name, like <code>"4PCS"</code>, or its number); your price for each size is in the list.</p>
        <Code>{`201 Created
{
  "data": {
    "number": "DG7KQ2MX", "reference": "MYSHOP-1042", "status": "confirmed",
    "quantity": 1, "unit_price": 29750, "delivery_fee": 1000, "total_charged": 30750, "currency": "NGN",
    "tracking_url": "https://www.deedeegifts.store/track/DG7KQ2MX?k=...",
    ...
  },
  "wallet_balance": 69250
}`}</Code>
        <p>Share the <code>tracking_url</code> with your customer so they can follow the delivery.</p>
      </section>

      <section id="status"><h2>Order status</h2>
        <p><span className="verb get">GET</span> <code>/orders/&#123;number&#125;</code> · one order. <span className="verb get">GET</span> <code>/orders</code> · your latest 100, or <code>?reference=MYSHOP-1042</code>.</p>
        <table className="t"><thead><tr><th>status</th><th>Meaning</th></tr></thead><tbody>
          <tr><td><code>confirmed</code></td><td>Paid from your wallet; we are preparing the gift</td></tr>
          <tr><td><code>shipped</code></td><td>On the way</td></tr>
          <tr><td><code>delivered</code></td><td>Delivered</td></tr>
          <tr><td><code>rejected</code></td><td>We could not fulfil it. The amount is refunded to your wallet (<code>refunded: true</code>)</td></tr>
        </tbody></table>
      </section>

      <section id="balance"><h2>Wallet balance</h2>
        <p><span className="verb get">GET</span> <code>/balance</code></p>
        <Code>{`{ "data": { "business_name": "Chi's Gift Corner", "balance": 69250, "currency": "NGN", "discount_percent": 15 } }`}</Code>
      </section>

      <section id="errors"><h2>Errors</h2>
        <p>Errors return a JSON body like <code>{`{ "error": { "code": "insufficient_balance", "message": "..." } }`}</code>.</p>
        <table className="t"><thead><tr><th>HTTP</th><th>code</th><th>What to do</th></tr></thead><tbody>
          <tr><td>401</td><td><code>missing_key</code> / <code>invalid_key</code></td><td>Check your key, or create a new one</td></tr>
          <tr><td>402</td><td><code>insufficient_balance</code></td><td>Top up your wallet, then retry with the same reference</td></tr>
          <tr><td>403</td><td><code>not_allowed</code></td><td>Your reseller account is not active</td></tr>
          <tr><td>404</td><td><code>product_not_found</code> / <code>not_found</code></td><td>Use an id from GET /products</td></tr>
          <tr><td>422</td><td><code>missing_fields</code> / <code>bad_quantity</code> / <code>bad_phone</code></td><td>Fix the fields named in the message</td></tr>
        </tbody></table>
        <p>Need help? Message us on <a href="https://wa.me/2349035206681" target="_blank" rel="noopener noreferrer">WhatsApp</a>.</p>
      </section>
    </main>
  );
}

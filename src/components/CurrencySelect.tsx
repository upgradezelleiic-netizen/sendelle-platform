export const CURRENCY_LIST = ['NGN', 'USD', 'GBP', 'EUR', 'CAD', 'AED'];
export default function CurrencySelect({ name = 'currency', defaultValue, skipNgn }: { name?: string; defaultValue?: string; skipNgn?: boolean }) {
  return <select name={name} defaultValue={defaultValue}>{CURRENCY_LIST.filter((c) => !(skipNgn && c === 'NGN')).map((c) => <option key={c}>{c}</option>)}</select>;
}

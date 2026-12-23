// "How cost is worked out": a closed disclosure at AI use's foot, with the price sets the estimates use (§3.7): since Phase
// 1.70 two companies' prices, and what Claude takes to keep something in its cache (design.md §5.9).
// Area: owner

import { useState } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { cost, count, day, fullDay, model } from '../format';
import { usePrices } from '../ownerQueries';

// "$2.00", or "$0.125" when a price has a third decimal; "—" for a price that company doesn't have.
const per = (value) => (value === null || value === undefined ? '—' : `$${Number(value).toFixed(3).replace(/0$/, '')}`);
const companyOf = (name) => (name.startsWith('claude') ? 'Anthropic' : 'Google');
// A price set applies up to, not on, its end day (prices.py: at < valid_to), so its last day is the day before:
// "1 Jan 2026 – 31 Dec 2026" (QA's Section 4 P2-2).
const lastDay = (end) => new Date(Date.parse(end) - 86400000);

// `unused`: what the tries that weren't used cost in the page's days, which `during` names.
export default function CostNotes({ during, unused }) {
  const [open, setOpen] = useState(false);
  const prices = usePrices(open);
  return (
    <section className="owner-card owner-cost-notes" data-open={open ? 'true' : 'false'}>
      <button aria-expanded={open} className="owner-viewer-head" onClick={() => setOpen(!open)} type="button">
        <ExpandMoreRounded aria-hidden="true" className="owner-viewer-arrow" />
        <span>How cost is worked out</span>
      </button>
      {open ? (
        <div className="owner-cost-body">
          <ul>
            <li>Cost is an estimate from tokens and the list prices of Anthropic and Google, without VAT.</li>
            <li>
              Thinking is charged at the output price. Cached input is cheaper. With Claude, keeping something in the
              cache costs a little extra the first time.
            </li>
            <li>
              When the fallback does the work, a try that Claude had already begun can cost something too. It&apos;s
              counted{Number(unused) ? `: ${cost(unused)} ${during}` : ''}.
            </li>
            <li>A call that got no reply has no known cost, and is listed under Needs attention.</li>
            <li>
              Until 31 Dec 2026, Google bills the standard price and gives 50% back as credits, so the bill&apos;s lines
              differ.
            </li>
          </ul>
          {prices.data ? (
            <div className="owner-price-scroll">
              <table className="owner-where-table owner-price-table">
                <caption>USD per million tokens</caption>
                <thead>
                  <tr>
                    <th scope="col">Model</th>
                    <th scope="col">Endpoint</th>
                    <th scope="col">From</th>
                    <th scope="col">To</th>
                    <th scope="col">Input</th>
                    <th scope="col">Cached input</th>
                    <th scope="col">Cache writing</th>
                    <th scope="col">Output and thinking</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.data.items.map((price) => (
                    <tr key={`${price.model}-${price.endpoint}-${price.valid_from}-${price.from_input_tokens}`}>
                      <td>
                        {model(price.model)}
                        {price.from_input_tokens ? (
                          <span className="owner-sub">When the input is over {count(price.from_input_tokens - 1)}</span>
                        ) : null}
                      </td>
                      <td>{price.endpoint}</td>
                      <td>{fullDay(price.valid_from)}</td>
                      <td>{price.valid_to ? fullDay(lastDay(price.valid_to)) : '—'}</td>
                      <td>{per(price.input_usd_per_million)}</td>
                      <td>{per(price.cached_input_usd_per_million)}</td>
                      <td>{per(price.cache_write_usd_per_million)}</td>
                      <td>{per(price.output_usd_per_million)}</td>
                      <td>
                        <a className="owner-link" href={price.source_url} rel="noreferrer" target="_blank">
                          {companyOf(price.model)}
                        </a>{' '}
                        · checked {day(price.checked_on)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

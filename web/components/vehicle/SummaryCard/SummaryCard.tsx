import { formatMoney } from '@/lib/format';
import type { Summary } from '@/lib/types';
import styles from './SummaryCard.module.css';

export default function SummaryCard({ summary }: { summary: Summary }) {
  return (
    <dl className={styles.card}>
      <div>
        <dt>Spent</dt>
        <dd>{formatMoney(summary.spent)}</dd>
      </div>
      <div>
        <dt>Planned</dt>
        <dd>{formatMoney(summary.planned)}</dd>
      </div>
    </dl>
  );
}

import { useEffect, useState } from 'react';
import { api } from '../api.js';

const FILTERS = [
  { key: 'pending', label: 'Pending' },
  { key: 'paid', label: 'Paid' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];

// Admin: vendor withdrawal requests. Pay the amount to the vendor's UPI ID yourself,
// then mark it paid with the UPI transaction reference (UTR). Rejecting returns the money.
export default function WithdrawalsPage() {
  const [filter, setFilter] = useState('pending');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [utrById, setUtrById] = useState({});
  const [busyId, setBusyId] = useState(null);

  async function load(status = filter) {
    setLoading(true);
    setError('');
    try {
      const data = await api(`admin-withdrawals.php?status=${status}`);
      setRows(data.withdrawals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filter);
  }, [filter]);

  async function act(row, action) {
    setError('');
    setMessage('');
    const utr = (utrById[row.id] || '').trim();
    if (action === 'paid' && !utr) {
      setError('Enter the UPI transaction reference (UTR) before marking it paid.');
      return;
    }
    if (action === 'rejected' && !window.confirm(`Reject ₹${row.amount} for ${row.vendor_name || 'this vendor'}? The money goes back to their balance.`)) {
      return;
    }
    setBusyId(row.id);
    try {
      await api('admin-withdrawal-action.php', {
        method: 'POST',
        body: { id: row.id, action, utr },
      });
      setMessage(action === 'paid' ? `Marked ₹${row.amount} as paid.` : `Rejected withdrawal #${row.id}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section>
      <h2 style={{ marginTop: 0 }}>Vendor withdrawals</h2>
      <p style={{ color: '#555', fontSize: 14, maxWidth: 720 }}>
        Pay each request to the vendor's UPI ID from your own account, then enter the UTR and mark it paid.
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            style={{ ...styles.small, ...(filter === f.key ? styles.activeFilter : {}) }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <p style={{ color: '#c00' }}>{error}</p>}
      {message && <p style={{ color: '#065f46' }}>{message}</p>}

      {loading ? (
        <p>Loading…</p>
      ) : rows.length === 0 ? (
        <p>No withdrawal requests here.</p>
      ) : (
        <div style={styles.scroll}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>#</th>
                <th style={styles.th}>Vendor</th>
                <th style={styles.th}>Amount</th>
                <th style={styles.th}>UPI ID</th>
                <th style={styles.th}>Requested</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td style={styles.td}>{row.id}</td>
                  <td style={styles.td}>
                    {row.vendor_name || `Vendor ${row.vendor_id}`}
                    <div style={{ fontSize: 12, color: '#777' }}>{row.vendor_phone}</div>
                  </td>
                  <td style={styles.td}>₹{Number(row.amount).toFixed(2)}</td>
                  <td style={styles.td}>{row.upi_id}</td>
                  <td style={styles.td}>{row.created_at}</td>
                  <td style={styles.td}>
                    {row.status}
                    {row.utr && <div style={{ fontSize: 12, color: '#777' }}>UTR {row.utr}</div>}
                  </td>
                  <td style={styles.td}>
                    {row.status === 'pending' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 200 }}>
                        <input
                          placeholder="UTR from your UPI app"
                          value={utrById[row.id] || ''}
                          onChange={(e) => setUtrById({ ...utrById, [row.id]: e.target.value })}
                          style={styles.input}
                        />
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            disabled={busyId === row.id}
                            onClick={() => act(row, 'paid')}
                            style={styles.small}
                          >
                            Mark paid
                          </button>
                          <button
                            disabled={busyId === row.id}
                            onClick={() => act(row, 'rejected')}
                            style={styles.small}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const styles = {
  input: { width: '100%', padding: '6px 8px', border: '1px solid #ccc', borderRadius: 6, boxSizing: 'border-box' },
  scroll: { overflowX: 'auto', borderRadius: 8 },
  table: { width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 8, overflow: 'hidden' },
  th: { textAlign: 'left', padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #eee', fontSize: 13 },
  td: { padding: '9px 12px', borderBottom: '1px solid #f0f0f0', fontSize: 14, verticalAlign: 'top' },
  small: { padding: '5px 10px', border: '1px solid #ccc', borderRadius: 5, background: '#fff', cursor: 'pointer' },
  activeFilter: { background: '#f15a0b', color: '#fff', borderColor: '#f15a0b' },
};

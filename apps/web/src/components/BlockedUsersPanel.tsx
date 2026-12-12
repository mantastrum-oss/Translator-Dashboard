import { useState, type FormEvent } from 'react';

import type { BlockedUserRow } from '../types/metrics';
import { formatUtcShort } from '../lib/format';
import { UserCell } from './IdCell';
import { PlusIcon } from './icons';
import { Panel, Table } from './Panel';

const userIdPattern = /^\d{17,20}$/;

interface BlockedUsersPanelProps {
  rows: BlockedUserRow[];
  total: number;
  loading: boolean;
  error: string | null;
  onBlock: (userId: string) => Promise<void>;
  onUnblock: (userId: string) => void;
}

/** Blocked users; blocking by ID hides behind "Blokuoti pagal ID" (rarely needed). */
export function BlockedUsersPanel({ rows, total, loading, error, onBlock, onUnblock }: BlockedUsersPanelProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function closeForm() {
    setFormOpen(false);
    setUserId('');
    setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = userId.trim();
    if (!userIdPattern.test(id)) {
      setFormError('Įveskite Discord naudotojo ID (17–20 skaitmenų).');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onBlock(id);
      closeForm();
    } catch (saveError) {
      setFormError((saveError as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel
      title="Užblokuoti naudotojai"
      count={total}
      aside={
        !formOpen && (
          <button type="button" onClick={() => setFormOpen(true)} className="btn btn-sm">
            <PlusIcon />
            <span className="txt w-100">Blokuoti pagal ID</span>
          </button>
        )
      }
    >
      {formOpen && (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="block-user-id">
            Discord naudotojo ID
          </label>
          <input
            id="block-user-id"
            autoFocus
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            placeholder="Discord naudotojo ID"
            inputMode="numeric"
            className="input input-plain min-w-0 flex-[1_1_224px] sm:max-w-[280px]"
          />
          <button type="submit" disabled={saving} className="btn btn-danger">
            {saving ? 'Blokuojama…' : 'Blokuoti'}
          </button>
          <button type="button" onClick={closeForm} className="btn btn-ghost">
            Atšaukti
          </button>
          {formError && (
            <p role="alert" className="m-0 w-full text-sm text-danger-fg">
              {formError}
            </p>
          )}
        </form>
      )}
      {error && <p className="m-0 text-sm text-danger-fg">{error}</p>}
      {loading && rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Įkeliama…</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Užblokuotų naudotojų nėra.</p>
      ) : (
        <Table
          className="t-52"
          head={
            <>
              <th scope="col">Naudotojas</th>
              <th scope="col" className="r opt cw-blocked">
                Užblokuota (UTC)
              </th>
              <th className="cw-unblock">
                <span className="sr-only">Veiksmai</span>
              </th>
            </>
          }
        >
          {rows.map((row) => (
            <tr key={row.user_id}>
              <td>
                <UserCell id={row.user_id} extra={`${formatUtcShort(row.blocked_at)} UTC`} />
              </td>
              <td className="r opt">{formatUtcShort(row.blocked_at)}</td>
              <td className="r">
                <button type="button" onClick={() => onUnblock(row.user_id)} className="btn btn-sm">
                  Atblokuoti
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

import { useState, type ReactNode } from 'react';

import { useDiscordUser } from '../hooks/useDiscordUsers';
import { CheckIcon, CopyIcon } from './icons';

function CopyButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard?.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the ID is still selectable.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? `Nukopijuota: ${id}` : `Kopijuoti ${id}`}
      title={copied ? 'Nukopijuota' : 'Kopijuoti ID'}
      className="btn btn-ghost btn-sm btn-icon"
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}

function BlockedBadge() {
  return <span className="badge badge-danger">Užblokuotas</span>;
}

/**
 * A server ID with a copy button. The ID's box is rounded up to the 4px grid
 * (digits are 1ch wide in the mono font), so the button never lands on half a pixel.
 * `extra` is a line shown on phones, under the ID.
 */
export function IdCell({ id, extra }: { id: string; extra?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <span className="mono text-strong" style={{ display: 'inline-block', width: `round(up, ${id.length}ch, 4px)` }}>
          {id}
        </span>
        <CopyButton id={id} />
      </span>
      {extra && <span className="sm-only mono">{extra}</span>}
    </span>
  );
}

/**
 * A user: avatar and display name with the ID under it, once the name has
 * been looked up from Discord; until then (or without one), the ID alone.
 * Copying the ID is in the row's menu. `extra` is a line shown on phones,
 * where the table's secondary columns are hidden.
 */
export function UserCell({ id, blocked = false, extra }: { id: string; blocked?: boolean; extra?: ReactNode }) {
  const user = useDiscordUser(id);
  const phoneLine = extra ? <span className="sm-only mono">{extra}</span> : null;

  const badge = blocked ? <BlockedBadge /> : null;
  return (
    <span className="flex min-w-0 items-center gap-2">
      {user ? (
        <img src={user.avatar_url} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" className="avatar" />
      ) : (
        <span className="avatar avatar-empty" aria-hidden="true" />
      )}
      <span className="flex min-w-0 flex-col">
        {user && (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2">
            <span className="max-w-full truncate font-medium text-fg" title={user.username === user.display_name ? user.username : `${user.display_name} (@${user.username})`}>
              {user.display_name}
            </span>
            {badge}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-2">
          <span className={`mono font-mono truncate ${user ? '!text-dim' : ''}`}>{id}</span>
          {!user && badge}
        </span>
        {phoneLine}
      </span>
    </span>
  );
}

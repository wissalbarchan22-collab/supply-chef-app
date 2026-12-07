/**
 * InvitedCustomers.tsx
 *
 * Displays pending invitations sent by the supplier to restaurants.
 * Shown as the "Invitations" tab inside the Customers page.
 *
 * Data sources:
 *   - business_invitations  (the invitation record + status)
 *   - pending_businesses    (shadow profile — exists until restaurant registers)
 *
 * Actions per row:
 *   - Resend WhatsApp (calls InvitationService.resend)
 *   - Copy invite link
 *   - Delete invitation
 */

import { useState, useEffect } from 'react';
import {
  Clock, CheckCircle2, AlertTriangle, Send, Copy,
  Trash2, Loader2, RefreshCw, Plus, Link,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../../lib/supabase';
import { InvitationService } from '../../../lib/services/invitationService';
import { useBusiness } from '../../../lib/context/BusinessContext';

// ─── Types ────────────────────────────────────────────────────────

type InvStatus = 'pending' | 'accepted' | 'expired';

interface PendingInvitation {
  id:            string;
  token:         string;
  status:        InvStatus;
  invitee_phone: string | null;
  invitee_name:  string | null;
  created_at:    string;
  expires_at:    string;
  accepted_at:   string | null;
  whatsapp_sent: boolean;
  // from pending_businesses join
  restaurant_name:     string;
  restaurant_phone:    string | null;
  restaurant_contact:  string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 60)  return `il y a ${mins} min`;
  if (hours < 24) return `il y a ${hours}h`;
  return `il y a ${days} jour${days > 1 ? 's' : ''}`;
}

function isExpired(expiresAt: string): boolean {
  return new Date(expiresAt) < new Date();
}

// ─── Skeleton ─────────────────────────────────────────────────────

const Skeleton = () => (
  <div className="bg-white rounded-2xl p-4 mb-3 border border-gray-100 animate-pulse">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-11 h-11 rounded-full bg-gray-200 flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 bg-gray-200 rounded w-36" />
        <div className="h-3 bg-gray-100 rounded w-24" />
      </div>
      <div className="w-20 h-6 bg-gray-100 rounded-full" />
    </div>
    <div className="flex gap-2">
      <div className="flex-1 h-9 bg-gray-100 rounded-xl" />
      <div className="w-9 h-9 bg-gray-100 rounded-xl" />
      <div className="w-9 h-9 bg-gray-100 rounded-xl" />
    </div>
  </div>
);

// ─── Status badge ─────────────────────────────────────────────────

const StatusBadge = ({ status, expiresAt, acceptedAt }: {
  status: InvStatus; expiresAt: string; acceptedAt: string | null;
}) => {
  const expired = isExpired(expiresAt) && status === 'pending';
  const finalStatus = expired ? 'expired' : status;

  if (finalStatus === 'accepted') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-green-50 text-green-700">
        <CheckCircle2 className="w-3 h-3" />
        Rejoint {acceptedAt ? timeAgo(acceptedAt) : ''}
      </span>
    );
  }
  if (finalStatus === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-600">
        <AlertTriangle className="w-3 h-3" />
        Expirée
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-600">
      <Clock className="w-3 h-3" />
      En attente
    </span>
  );
};

// ─── Invitation Card ──────────────────────────────────────────────

interface CardProps {
  inv:       PendingInvitation;
  onResend:  (id: string) => Promise<void>;
  onDelete:  (id: string) => Promise<void>;
  onCopy:    (token: string) => void;
}

const InvitationCard = ({ inv, onResend, onDelete, onCopy }: CardProps) => {
  const [resending, setResending] = useState(false);
  const [deleting,  setDeleting]  = useState(false);
  const [copied,    setCopied]    = useState(false);

  const expired     = isExpired(inv.expires_at) && inv.status === 'pending';
  const finalStatus = expired ? 'expired' : inv.status;
  const isAccepted  = finalStatus === 'accepted';

  const handleResend = async () => {
    setResending(true);
    await onResend(inv.id);
    setResending(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(inv.id);
    setDeleting(false);
  };

  const handleCopy = () => {
    onCopy(inv.token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`bg-white rounded-2xl mb-3 border transition-all shadow-sm overflow-hidden
      ${isAccepted ? 'border-green-200' : expired ? 'border-red-100' : 'border-gray-100'}`}>

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        {/* Avatar initials */}
        <div className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-bold
          ${isAccepted ? 'bg-green-100 text-green-700' : expired ? 'bg-red-50 text-red-400' : 'bg-amber-50 text-amber-600'}`}>
          {(inv.restaurant_name || inv.invitee_name || '?').charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold text-gray-900 truncate">
            {inv.restaurant_name || inv.invitee_name || 'Restaurant'}
          </h3>
          <div className="flex items-center gap-2 mt-0.5">
            {(inv.restaurant_phone || inv.invitee_phone) && (
              <span className="text-xs text-gray-400">
                {inv.restaurant_phone || inv.invitee_phone}
              </span>
            )}
            {inv.restaurant_contact && (
              <span className="text-xs text-gray-300">·</span>
            )}
            {inv.restaurant_contact && (
              <span className="text-xs text-gray-400">{inv.restaurant_contact}</span>
            )}
          </div>
        </div>

        <StatusBadge
          status={inv.status}
          expiresAt={inv.expires_at}
          acceptedAt={inv.accepted_at}
        />
      </div>

      {/* Timestamp */}
      <div className="px-4 pb-3">
        <p className="text-[11px] text-gray-400">
          Invitation envoyée {timeAgo(inv.created_at)}
          {!isAccepted && !expired && (
            <span className="ml-1">
              · expire dans {Math.max(0, Math.ceil((new Date(inv.expires_at).getTime() - Date.now()) / 86400000))} jour{Math.ceil((new Date(inv.expires_at).getTime() - Date.now()) / 86400000) > 1 ? 's' : ''}
            </span>
          )}
        </p>
      </div>

      {/* If accepted — show redirect hint */}
      {isAccepted ? (
        <div className="mx-4 mb-4 px-3 py-2 bg-green-50 rounded-xl border border-green-100">
          <p className="text-xs text-green-700 font-medium">
            ✓ Ce restaurant est maintenant visible dans l'onglet Clients actifs
          </p>
        </div>
      ) : (
        /* Actions for pending/expired */
        <div className="flex gap-2 px-4 pb-4">
          {/* Resend button */}
          <button
            onClick={handleResend}
            disabled={resending}
            className="flex-1 flex items-center justify-center gap-2 h-9 rounded-xl text-xs font-semibold
              bg-green-50 text-green-700 hover:bg-green-100 disabled:opacity-60 transition-colors"
          >
            {resending
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Send className="w-3.5 h-3.5" />}
            {expired ? 'Renvoyer l\'invitation' : 'Relancer WhatsApp'}
          </button>

          {/* Copy link */}
          <button
            onClick={handleCopy}
            title="Copier le lien"
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors
              ${copied ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
          >
            {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>

          {/* Delete */}
          <button
            onClick={handleDelete}
            disabled={deleting}
            title="Supprimer l'invitation"
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-red-50 text-red-400
              hover:bg-red-100 disabled:opacity-60 transition-colors"
          >
            {deleting
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Trash2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────

interface InvitedCustomersProps {
  embedded?: boolean;
}

export default function InvitedCustomers({ embedded = false }: InvitedCustomersProps) {
  const { activeBusiness } = useBusiness();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [toastMsg,    setToastMsg]    = useState<string | null>(null);

  useEffect(() => {
    if (activeBusiness) fetchInvitations();
  }, [activeBusiness]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const fetchInvitations = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from('business_invitations')
        .select(`
          id,
          token,
          status,
          invitee_phone,
          invitee_name,
          created_at,
          expires_at,
          accepted_at,
          whatsapp_sent,
          pending:pending_business_id (
            name,
            phone,
            contact_name
          )
        `)
        .eq('inviter_business_id', activeBusiness.id)
        .eq('direction', 'supplier_invites_restaurant')
        .order('created_at', { ascending: false });

      if (err) throw err;

      const mapped: PendingInvitation[] = (data ?? []).map((row: any) => ({
        id:            row.id,
        token:         row.token,
        status:        row.status as InvStatus,
        invitee_phone: row.invitee_phone,
        invitee_name:  row.invitee_name,
        created_at:    row.created_at,
        expires_at:    row.expires_at,
        accepted_at:   row.accepted_at,
        whatsapp_sent: row.whatsapp_sent,
        restaurant_name:    row.pending?.name    ?? row.invitee_name ?? '',
        restaurant_phone:   row.pending?.phone   ?? row.invitee_phone ?? null,
        restaurant_contact: row.pending?.contact_name ?? null,
      }));

      setInvitations(mapped);
    } catch (e: any) {
      setError('Impossible de charger les invitations.');
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (invitationId: string) => {
    const sent = await InvitationService.resend(invitationId);
    if (sent) {
      showToast('Invitation renvoyée via WhatsApp ✓');
      fetchInvitations(); // refresh to update timestamp
    } else {
      showToast('Échec du renvoi — vérifiez le numéro');
    }
  };

  const handleDelete = async (invitationId: string) => {
    const { error } = await supabase
      .from('business_invitations')
      .delete()
      .eq('id', invitationId);

    if (!error) {
      setInvitations(prev => prev.filter(i => i.id !== invitationId));
      showToast('Invitation supprimée');
    }
  };

  const handleCopy = (token: string) => {
    const url = InvitationService.buildInviteUrl(token);
    navigator.clipboard.writeText(url).catch(() => {});
    showToast('Lien copié ✓');
  };

  // ── Render ──────────────────────────────────────────────────────

  const pending  = invitations.filter(i => i.status === 'pending' && !isExpired(i.expires_at));
  const accepted = invitations.filter(i => i.status === 'accepted');
  const expired  = invitations.filter(i => i.status === 'pending' && isExpired(i.expires_at));

  if (loading) {
    return (
      <div className="p-4">
        {[1, 2, 3].map(i => <Skeleton key={i} />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20 px-4">
        <p className="text-red-500 mb-3 text-sm">{error}</p>
        <button onClick={fetchInvitations} className="flex items-center gap-2 mx-auto px-4 py-2 bg-green-600 text-white rounded-full text-sm font-medium">
          <RefreshCw className="w-4 h-4" /> Réessayer
        </button>
      </div>
    );
  }

  if (invitations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center mt-12 px-6">
        <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <Link className="w-8 h-8 text-gray-300" />
        </div>
        <h2 className="text-xl font-bold mb-2 text-gray-900">Aucune invitation envoyée</h2>
        <p className="text-gray-500 text-sm max-w-xs mb-6">
          Ajoutez un client restaurant pour lui envoyer une invitation WhatsApp.
        </p>
        <button
          onClick={() => navigate('/supplier/customers/add')}
          className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-full text-sm font-semibold hover:bg-green-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Ajouter un client
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-full shadow-lg whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      <div className={embedded ? 'px-4 py-3' : 'p-4'}>

        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[
            { label: 'En attente', value: pending.length,  color: 'text-amber-600',  bg: 'bg-amber-50'  },
            { label: 'Rejoints',   value: accepted.length, color: 'text-green-700',  bg: 'bg-green-50'  },
            { label: 'Expirées',   value: expired.length,  color: 'text-red-500',    bg: 'bg-red-50'    },
          ].map(s => (
            <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center border border-gray-100`}>
              <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
              <p className="text-[10px] text-gray-400 font-medium mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Pending section */}
        {pending.length > 0 && (
          <>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              En attente ({pending.length})
            </p>
            {pending.map(inv => (
              <InvitationCard
                key={inv.id}
                inv={inv}
                onResend={handleResend}
                onDelete={handleDelete}
                onCopy={handleCopy}
              />
            ))}
          </>
        )}

        {/* Accepted section */}
        {accepted.length > 0 && (
          <>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 mt-4">
              Clients rejoints ({accepted.length})
            </p>
            {accepted.map(inv => (
              <InvitationCard
                key={inv.id}
                inv={inv}
                onResend={handleResend}
                onDelete={handleDelete}
                onCopy={handleCopy}
              />
            ))}
          </>
        )}

        {/* Expired section */}
        {expired.length > 0 && (
          <>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 mt-4">
              Expirées ({expired.length})
            </p>
            {expired.map(inv => (
              <InvitationCard
                key={inv.id}
                inv={inv}
                onResend={handleResend}
                onDelete={handleDelete}
                onCopy={handleCopy}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}
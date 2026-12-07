
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, Check, AlertCircle, Building2 } from 'lucide-react';
import { supabase } from '../lib/supabase/client';
import { InvitationService, InvitationPreview } from '../lib/services/invitationService';

const REDIRECT_URL = 'https://web.supplychef.ma/';

const PROPS = {
  supplier: {
    fr: [
      'Vos clients continuent de commander par WhatsApp — rien ne change pour eux',
      'Un tableau de bord pour toutes vos commandes entrantes',
      'Gérez votre catalogue, vos prix et vos promotions facilement',
      "Suivez l'historique et les habitudes de chaque client restaurant",
    ],
  },
  restaurant: {
    fr: [
      'Commandez toujours par WhatsApp — avec un historique automatique',
      'Suivez vos stocks en temps réel et évitez les ruptures',
      'Tous vos fournisseurs en un seul endroit',
      "C'est gratuit — inscription en 3 minutes",
    ],
  },
};

export default function JoinPage() {
  const [params] = useSearchParams();
  const token    = params.get('token') ?? '';

  const [preview,   setPreview]   = useState<InvitationPreview | null>(null);
  const [pageState, setPageState] = useState<'loading' | 'ready' | 'error' | 'done'>('loading');
  const [errorMsg,  setErrorMsg]  = useState('');

  // Form fields
  const [businessName, setBusinessName] = useState('');
  const [address,      setAddress]      = useState('');
  const [contactName,  setContactName]  = useState('');
  const [phone,        setPhone]        = useState('');
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [submitting,   setSubmitting]   = useState(false);
  const [formError,    setFormError]    = useState('');

  // ── Load invitation ──────────────────────────────────────────────

  useEffect(() => {
    if (!token) {
      setErrorMsg("Lien d'invitation invalide.");
      setPageState('error');
      return;
    }

    InvitationService.getByToken(token).then(inv => {
      if (!inv) {
        setErrorMsg('Invitation introuvable.');
        setPageState('error');
        return;
      }
      if (inv.status === 'accepted') {
        setErrorMsg('Cette invitation a déjà été utilisée.');
        setPageState('error');
        return;
      }
      if (inv.expired) {
        setErrorMsg("Ce lien d'invitation a expiré.");
        setPageState('error');
        return;
      }
      setPreview(inv);
      setBusinessName(inv.invitee.name  ?? '');
      setPhone(inv.invitee.phone        ?? '');
      setPageState('ready');
    });
  }, [token]);

  // ── Registration ─────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !email || !password || !businessName || !address || !contactName || !phone) return;

    setSubmitting(true);
    setFormError('');

    try {
      const businessType =
        preview.direction === 'restaurant_invites_supplier' ? 'supplier' : 'restaurant';

      // 1. Create or recover auth user
      let uid: string;

      const { data: auth, error: authErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: contactName,
            phone,
          },
        },
      });

      if (authErr) {
        if (
          authErr.status === 422 ||
          authErr.message?.toLowerCase().includes('already registered') ||
          authErr.message?.toLowerCase().includes('already been registered')
        ) {
          const { data: signIn, error: signInErr } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (signInErr || !signIn.user) {
            setFormError(
              'Un compte existe déjà avec cet email. Vérifiez votre mot de passe ou utilisez un autre email.'
            );
            setSubmitting(false);
            return;
          }
          uid = signIn.user.id;
        } else {
          throw new Error(authErr.message ?? 'Erreur création compte');
        }
      } else if (!auth.user) {
        throw new Error('Erreur création compte');
      } else {
        uid = auth.user.id;
      }

      // 2. Check for existing business (ghost account case)
      const { data: existingBiz } = await supabase
        .from('businesses')
        .select('id')
        .eq('user_id', uid)
        .maybeSingle();

      let bizId: string;

      if (existingBiz) {
        bizId = existingBiz.id;
      } else {
        // 3. Create businesses row
        //    trigger create_owner_team_member fires here and creates the owner team member
        const { data: biz, error: bizErr } = await supabase
          .from('businesses')
          .insert({
            name:          businessName,
            address,
            type:          businessType,
            user_id:       uid,
            supplier_type: preview.invitee.category ?? null,
          })
          .select('id')
          .single();

        if (bizErr || !biz) throw new Error(bizErr?.message ?? 'Erreur création profil');
        bizId = biz.id;

        // 4. Insert suppliers row — only for suppliers invited by a restaurant.
        //    The normal registration flow handles this automatically, but the
        //    join page bypasses it, so we must insert manually.
        //    - name and category are NOT NULL in the schema
        //    - delivery_days_enabled and cutoff_time_enabled default to true,
        //      but the check constraint (internal_only_delivery_settings) requires
        //      them to be NULL when is_internal = false — we must override explicitly.
        if (businessType === 'supplier') {
          const { error: supplierErr } = await supabase
            .from('suppliers')
            .insert({
              business_id:           bizId,
              name:                  businessName,
              category:              preview.invitee.category ?? 'general',
              is_internal:           false,
              // Override column defaults to satisfy check constraint
              delivery_days_enabled: null,
              cutoff_time_enabled:   null,
              // Populate from form data
              contact_phone:         phone ?? null,
              contact_email:         email ?? null,
              status:                'active',
            });

          if (supplierErr) throw new Error(supplierErr.message);
        }

        // 5. Create profile
        await supabase.from('profiles').upsert({
          id:          uid,
          full_name:   contactName,
          phone,
          business_id: bizId,
        });
      }

      // 6. Patch pending_businesses so RPC has correct data
      if (preview.pending_business_id) {
        await supabase
          .from('pending_businesses')
          .update({ name: businessName, contact_name: contactName })
          .eq('id', preview.pending_business_id);
      }

      // 7. Patch invitation invitee_name as extra safety
      await supabase
        .from('business_invitations')
        .update({ invitee_name: contactName })
        .eq('token', token);

      // 8. Accept invitation — creates supplier↔restaurant relationship
      await InvitationService.accept(token, bizId);

      setPageState('done');

      // Redirect to the web app login after a short success screen
      setTimeout(() => {
        window.location.href = REDIRECT_URL;
      }, 2500);

    } catch (err: any) {
      setFormError(err.message ?? 'Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Loading ──────────────────────────────────────────────────────

  if (pageState === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#22C55E] animate-spin" />
      </div>
    );
  }

  // ─── Error ────────────────────────────────────────────────────────

  if (pageState === 'error') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <AlertCircle className="w-14 h-14 text-red-400 mb-4" />
        <h1 className="text-xl font-semibold text-gray-900 mb-2">Lien invalide</h1>
        <p className="text-sm text-gray-500">{errorMsg}</p>
      </div>
    );
  }

  // ─── Success ──────────────────────────────────────────────────────

  if (pageState === 'done') {
    return (
      <div className="min-h-screen bg-[#22C55E] flex flex-col items-center justify-center px-6 text-center">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6">
          <Check className="w-12 h-12 text-[#22C55E]" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-2">Bienvenue sur Supply Chef !</h1>
        <p className="text-green-100 text-sm mb-6">
          Vous êtes connecté avec {preview?.inviter.name}.
        </p>
        <div className="flex items-center gap-2 text-green-100 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Redirection vers la connexion…</span>
        </div>
      </div>
    );
  }

  // ─── Ready ────────────────────────────────────────────────────────

  if (!preview) return null;

  const isSupplier = preview.direction === 'restaurant_invites_supplier';
  const props      = isSupplier ? PROPS.supplier.fr : PROPS.restaurant.fr;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center gap-3">
        <div className="w-8 h-8 bg-[#22C55E] rounded-lg flex items-center justify-center">
          <span className="text-white text-sm font-bold">SC</span>
        </div>
        <span className="font-semibold text-gray-900">Supply Chef</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-md mx-auto px-4 py-8 space-y-5">

          {/* Inviter card */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-3">
              {isSupplier ? 'Restaurant qui vous invite' : 'Votre fournisseur'}
            </p>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-green-50 flex items-center justify-center overflow-hidden shrink-0">
                {preview.inviter.logo_url
                  ? <img src={preview.inviter.logo_url} alt="" className="w-full h-full object-cover" />
                  : <Building2 className="w-6 h-6 text-[#22C55E]" />}
              </div>
              <div>
                <p className="font-semibold text-gray-900">{preview.inviter.name}</p>
                <p className="text-xs text-gray-400">
                  {isSupplier
                    ? 'vous a ajouté comme fournisseur'
                    : 'vous invite à rejoindre Supply Chef'}
                </p>
              </div>
            </div>
          </div>

          {/* Value props */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <p className="text-sm font-semibold text-gray-800 mb-4">
              Pourquoi rejoindre Supply Chef ?
            </p>
            <ul className="space-y-3">
              {props.map((p, i) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 text-[#22C55E]" />
                  </div>
                  <p className="text-sm text-gray-700">{p}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Registration form */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5">
            <h2 className="text-base font-semibold text-gray-900 mb-1">
              Créer votre compte gratuit
            </h2>
            <p className="text-xs text-gray-400 mb-5">3 minutes — aucune carte bancaire</p>

            {formError && (
              <div className="mb-4 px-4 py-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {isSupplier ? 'Nom de votre entreprise' : 'Nom du restaurant'} *
                </label>
                <input
                  type="text"
                  value={businessName}
                  onChange={e => setBusinessName(e.target.value)}
                  required
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Adresse *</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  required
                  placeholder="Ex: 12 Rue Hassan II, Casablanca"
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Votre nom (contact) *
                </label>
                <input
                  type="text"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  required
                  placeholder="Prénom et nom"
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Numéro WhatsApp *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  required
                  placeholder="+212600000000"
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="vous@exemple.com"
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Mot de passe * <span className="text-gray-400">(min. 8 caractères)</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  minLength={8}
                  className="w-full h-12 px-4 rounded-xl border border-gray-200 text-sm
                    focus:outline-none focus:ring-2 focus:ring-[#22C55E] focus:border-transparent"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !email || !password || !businessName || !address || !contactName || !phone}
                className="w-full h-12 bg-[#22C55E] text-white font-semibold rounded-xl
                  hover:bg-green-600 transition-colors
                  disabled:bg-gray-200 disabled:cursor-not-allowed
                  flex items-center justify-center gap-2"
              >
                {submitting
                  ? <Loader2 className="w-5 h-5 animate-spin" />
                  : 'Créer mon compte et rejoindre Supply Chef'}
              </button>

              <p className="text-[11px] text-center text-gray-400">
                En créant un compte vous acceptez nos{' '}
                <a href="/terms" className="underline">conditions d'utilisation</a>.
              </p>
            </form>
          </div>

          <div className="pb-6" />
        </div>
      </div>
    </div>
  );
}


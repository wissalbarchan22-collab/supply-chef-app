import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getSupplierProfile, SupplierProfile } from "../../../lib/services/suppliers";
import { useBusiness } from "../../../lib/context/BusinessContext";
import { useTranslation } from "react-i18next";

function useBreakpoint() {
  const [width, setWidth] = useState(typeof window !== "undefined" ? window.innerWidth : 375);
  useEffect(() => {
    const handler = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return { isMobile: width < 640, isTablet: width >= 640 && width < 1024, isDesktop: width >= 1024, width };
}

const ArrowLeft = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
);
const DotsIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>
);
const LocationIcon = ({ size = 14, color = "currentColor" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
);
const MailIcon  = ({ size = 17 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="1.8"><rect x="2" y="4" width="20" height="16" rx="2" /><polyline points="2,4 12,13 22,4" /></svg>);
const PhoneIcon = ({ size = 17 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="1.8"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.59 3.4 2 2 0 0 1 3.56 1.18h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.69a16 16 0 0 0 6 6l.88-.88a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7a2 2 0 0 1 1.72 2.03z" /></svg>);
const GlobeIcon = ({ size = 17 }: { size?: number }) => (<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#555" strokeWidth="1.8"><circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>);
const CopyIcon  = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="1.8"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>);
const CheckIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><polyline points="20 6 9 17 4 12" /></svg>);
const FarmLogo  = ({ size = 52 }: { size?: number }) => (
  <svg viewBox="0 0 52 52" width={size} height={size}>
    <circle cx="26" cy="26" r="26" fill="#2d7a2d" /><text x="26" y="20" textAnchor="middle" fontSize="7" fill="#fff" fontWeight="700" fontFamily="sans-serif">FARM</text><text x="26" y="29" textAnchor="middle" fontSize="7" fill="#a8d5a2" fontWeight="700" fontFamily="sans-serif">FRESH</text><ellipse cx="26" cy="38" rx="9" ry="4" fill="#a8d5a2" opacity="0.35" />
  </svg>
);

const ContactRow = ({ icon, content, fontSize = 13.5, padding = "11px 14px" }: any) => {
  const [copied, setCopied] = useState(false);
  const textToCopy = typeof content === 'string' ? content : (content as any)?.props?.children;
  const handleCopy = () => {
    if (textToCopy && typeof textToCopy === 'string') {
      navigator.clipboard.writeText(textToCopy);
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    }
  };
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f8f8f8", border: "1px solid #efefef", borderRadius: 10, padding }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <span style={{ flexShrink: 0 }}>{icon}</span>
        <span style={{ fontSize, color: "#333", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{content}</span>
      </div>
      <button onClick={handleCopy} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", flexShrink: 0, marginLeft: 8 }}>
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
};

const Divider = ({ mx = 16 }: { mx?: number }) => (<div style={{ height: 1, background: "#eee", margin: `0 ${mx}px` }} />);

const DeliveryTable = ({ deliveryDays, fontSize = 13.5, labelDay, labelCutoff }: { deliveryDays: any[]; fontSize?: number; labelDay: string; labelCutoff: string }) => (
  <div>
    <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 0 6px", fontSize: 13, color: "#999", fontWeight: 500, borderBottom: "1px solid #eee" }}>
      <span>{labelDay}</span><span>{labelCutoff}</span>
    </div>
    {deliveryDays.map(({ day, time, active }) => (
      <div key={day} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #f3f3f3", fontSize }}>
        <span style={{ color: active ? "#222" : "#bbb", textDecoration: active ? "none" : "line-through" }}>{day}</span>
        <span style={{ color: "#222" }}>{time}</span>
      </div>
    ))}
  </div>
);

interface SupplierProfileInfoProps {
  embedded?: boolean;
  embeddedSupplierId?: string;
  onNavigate?: (path: string) => void;
}

export default function SupplierProfileInfo({ embedded = false, embeddedSupplierId, onNavigate }: SupplierProfileInfoProps = {}) {
  const { t } = useTranslation();
  const params = useParams<{ supplierId: string }>();
  const routerNavigate = useNavigate();
  const { activeBusiness } = useBusiness();

  const supplierId = embeddedSupplierId ?? params.supplierId;
  const navigate   = onNavigate ?? routerNavigate;

  const [supplierData, setSupplierData] = useState<SupplierProfile | null>(null);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const [liked,        setLiked]        = useState(false);
  const { isMobile, isTablet, isDesktop } = useBreakpoint();

  useEffect(() => {
    if (!supplierId) {
      setError(t('supplierProfileInfo.error.noSupplierId'));
      setLoading(false); return;
    }
    if (!activeBusiness?.id) {
      setError(t('supplierProfileInfo.error.noActiveBusiness'));
      setLoading(false); return;
    }
    const fetchSupplierData = async () => {
      try {
        setLoading(true);
        const data = await getSupplierProfile(supplierId, activeBusiness.id);
        setSupplierData(data);
      } catch (err: any) {
        setError(err.message || t('supplierProfileInfo.error.failedToFetch'));
        console.error(err);
      } finally { setLoading(false); }
    };
    fetchSupplierData();
  }, [supplierId, activeBusiness, t]);

  const pad = isDesktop ? 32 : isTablet ? 24 : 16;
  const heroH = embedded ? 160 : (isDesktop ? 380 : isTablet ? 300 : 220);
  const titleSize = isDesktop ? 32 : isTablet ? 26 : 22;
  const bodySize  = isDesktop ? 15 : isTablet ? 14 : 13.5;
  const logoSize  = isDesktop ? 72 : isTablet ? 60 : 52;
  const catIconSz = isDesktop ? 80 : isTablet ? 70 : 60;
  const catFontSz = isDesktop ? 13 : isTablet ? 12 : 11;
  const catW      = isDesktop ? 100 : isTablet ? 84 : 72;
  const statFont  = isDesktop ? 16 : isTablet ? 15 : 14;
  const iconSize  = isDesktop ? 20 : 17;
  const contactFS = isDesktop ? 14.5 : isTablet ? 14 : 13.5;
  const btnFontSz = isDesktop ? 16 : 15;
  const btnPadding = isDesktop ? "16px 24px" : "14px 24px";

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: embedded ? 200 : '100vh' }}>{t('supplierProfileInfo.loading')}</div>;
  if (error)   return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: embedded ? 200 : '100vh', color: 'red', padding: 16, textAlign: 'center' }}>{t('supplierProfileInfo.error.prefix')}{error}</div>;
  if (!supplierData) return null;

  const { name, description, heroImage, logo, location, cutoffTime, contactInfo, minimumOrder, deliveryFee, deliverySchedule, categories } = supplierData;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #f0f0f0; font-family: 'DM Sans', 'Segoe UI', sans-serif; }
        ::-webkit-scrollbar { display: none; }
        .cat-icon { transition: background 0.15s, transform 0.15s; }
        .cat-item:hover .cat-icon { background: #e8e8e8 !important; transform: scale(1.07); }
        .browse-btn { transition: background 0.2s, color 0.2s; }
        .browse-btn:hover { background: #111 !important; color: #fff !important; }
        .hero-btn { transition: transform 0.12s; }
        .hero-btn:hover { transform: scale(1.08); }
      `}</style>

      <div style={{ fontFamily: "'DM Sans','Segoe UI',sans-serif", background: embedded ? "#fff" : "#f0f0f0", minHeight: embedded ? "unset" : "100vh" }}>
        <div style={{ maxWidth: embedded ? "100%" : (isDesktop ? 1140 : isTablet ? 700 : "100%"), margin: "0 auto", background: "#fff", minHeight: embedded ? "unset" : "100vh", display: (!embedded && isDesktop) ? "grid" : "block", gridTemplateColumns: (!embedded && isDesktop) ? "1fr 420px" : undefined, boxShadow: (!embedded && (isDesktop || isTablet)) ? "0 0 80px rgba(0,0,0,0.07)" : "none" }}>
          <div style={{ gridColumn: (!embedded && isDesktop) ? "1" : undefined }}>
            <div style={{ width: "100%", height: heroH, position: "relative", overflow: "hidden" }}>
              <img src={heroImage} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 30%", display: "block" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom,rgba(0,0,0,0.05),rgba(0,0,0,0.28))" }} />

              {!embedded && (
                <button className="hero-btn" onClick={() => navigate(-1 as any)} style={{ position: "absolute", top: 16, left: 16, width: isDesktop ? 42 : 36, height: isDesktop ? 42 : 36, background: "#fff", borderRadius: "50%", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 6px rgba(0,0,0,0.18)" }}>
                  <ArrowLeft size={isDesktop ? 20 : 18} />
                </button>
              )}

              <div style={{ position: "absolute", top: 16, right: 16, display: "flex", gap: 8 }}>
                <button className="hero-btn" onClick={() => setLiked(v => !v)} style={{ width: isDesktop ? 42 : 36, height: isDesktop ? 42 : 36, background: "#fff", borderRadius: "50%", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 6px rgba(0,0,0,0.18)" }}>
                  <svg width={isDesktop ? 20 : 18} height={isDesktop ? 20 : 18} viewBox="0 0 24 24" fill={liked ? "#ef4444" : "none"} stroke={liked ? "#ef4444" : "#333"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
                {!embedded && <button className="hero-btn" style={{ width: isDesktop ? 42 : 36, height: isDesktop ? 42 : 36, background: "#fff", borderRadius: "50%", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 6px rgba(0,0,0,0.18)" }}><DotsIcon size={isDesktop ? 20 : 18} /></button>}
              </div>
            </div>

            <div style={{ position: "relative", marginTop: -(logoSize / 2), marginLeft: pad, marginBottom: 10 }}>
              <div style={{ width: logoSize, height: logoSize, borderRadius: "50%", border: `${isDesktop ? 4 : 3}px solid #fff`, boxShadow: "0 2px 12px rgba(0,0,0,0.15)", overflow: "hidden" }}>
                {logo === 'FarmLogo' ? <FarmLogo size={logoSize} /> : <img src={logo as string} alt={`${name} Logo`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
              </div>
            </div>

            <div style={{ padding: `0 ${pad}px ${pad}px` }}>
              <h1 style={{ fontSize: titleSize, fontWeight: 700, color: "#111", marginBottom: 10 }}>{name}</h1>
              <p style={{ fontSize: bodySize, color: "#555", lineHeight: 1.65, marginBottom: 14 }}>{description}</p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: isDesktop ? 14 : 12.5, color: "#888" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}><LocationIcon size={isDesktop ? 15 : 14} color="#888" />{location}</span>
                <span>{t('supplierProfileInfo.cutoffAt', { time: cutoffTime })}</span>
              </div>
            </div>

            {(!isDesktop || embedded) && (
              <>
                <Divider mx={pad} />
                <div style={{ padding: `10px ${pad}px`, display: "flex", flexDirection: "column", gap: 8 }}>
                  <ContactRow icon={<MailIcon size={iconSize} />}  content={contactInfo.email}   fontSize={contactFS} />
                  <ContactRow icon={<PhoneIcon size={iconSize} />} content={contactInfo.phone}   fontSize={contactFS} />
                  <ContactRow icon={<GlobeIcon size={iconSize} />} content={<a href={`http://${contactInfo.website}`} target="_blank" rel="noopener noreferrer" style={{ color: "#2563eb" }}>{contactInfo.website}</a>} fontSize={contactFS} />
                  <ContactRow icon={<LocationIcon size={iconSize} color="#555" />} content={contactInfo.address} fontSize={contactFS} />
                </div>
                <Divider mx={pad} />
                <div style={{ padding: `14px ${pad}px`, display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: statFont, color: "#888" }}>{t('supplierProfileInfo.minimumOrder')}</span>
                  <span style={{ fontSize: statFont, fontWeight: 700, color: "#111" }}>${minimumOrder.toFixed(2)}</span>
                </div>
                <Divider mx={pad} />
                <div style={{ padding: `0 ${pad}px 8px`, marginTop: 10 }}>
                  <DeliveryTable deliveryDays={deliverySchedule} fontSize={isTablet ? 14 : 13.5}
                    labelDay={t('supplierProfileInfo.delivery.days')} labelCutoff={t('supplierProfileInfo.delivery.cutoff')} />
                </div>
                <Divider mx={pad} />
                <div style={{ padding: `14px ${pad}px`, display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: statFont, color: "#888" }}>{t('supplierProfileInfo.deliveryFees')}</span>
                  <span style={{ fontSize: statFont, fontWeight: 700, color: "#111" }}>${deliveryFee.toFixed(2)}</span>
                </div>
                <Divider mx={pad} />
              </>
            )}

            <div style={{ padding: `${pad}px ${pad}px 8px` }}>
              <h2 style={{ fontSize: isDesktop ? 24 : 20, fontWeight: 700, color: "#111", marginBottom: 16 }}>
                {t('supplierProfileInfo.browseCategories')}
              </h2>
              {isDesktop && !embedded ? (
                <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${catW}px, 1fr))`, gap: 16 }}>
                  {categories.map(({ icon, name: catName }) => (
                    <div key={catName} className="cat-item" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, cursor: "pointer" }}>
                      <div className="cat-icon" style={{ width: catIconSz, height: catIconSz, borderRadius: 16, background: "#f5f5f5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34 }}>{icon}</div>
                      <span style={{ fontSize: catFontSz, color: "#444", textAlign: "center", lineHeight: 1.3 }}>{catName}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8 }}>
                  {categories.map(({ icon, name: catName }) => (
                    <div key={catName} className="cat-item" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0, width: catW, cursor: "pointer" }}>
                      <div className="cat-icon" style={{ width: catIconSz, height: catIconSz, borderRadius: 12, background: "#f5f5f5", display: "flex", alignItems: "center", justifyContent: "center", fontSize: isTablet ? 30 : 28 }}>{icon}</div>
                      <span style={{ fontSize: catFontSz, color: "#444", textAlign: "center", lineHeight: 1.3 }}>{catName}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ padding: `12px ${pad}px ${pad + 8}px` }}>
              <button className="browse-btn" onClick={() => navigate(`/supplier/catalog?supplierId=${supplierId}`)}
                style={{ display: "block", width: "100%", padding: btnPadding, border: "1.5px solid #222", borderRadius: 50, background: "#fff", fontSize: btnFontSz, fontWeight: 600, color: "#111", cursor: "pointer", fontFamily: "inherit" }}>
                {t('supplierProfileInfo.browseCatalog')}
              </button>
            </div>
          </div>

          {/* Desktop right column */}
          {isDesktop && !embedded && (
            <div style={{ gridColumn: "2", borderLeft: "1px solid #eee", display: "flex", flexDirection: "column" }}>
              <div style={{ padding: `${pad}px ${pad}px 0`, display: "flex", flexDirection: "column", gap: 10 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: "#111", marginBottom: 4 }}>{t('supplierProfileInfo.contactInfo')}</h3>
                <ContactRow icon={<MailIcon size={iconSize} />}  content={contactInfo.email}   fontSize={contactFS} padding="13px 16px" />
                <ContactRow icon={<PhoneIcon size={iconSize} />} content={contactInfo.phone}   fontSize={contactFS} padding="13px 16px" />
                <ContactRow icon={<GlobeIcon size={iconSize} />} content={<a href={`http://${contactInfo.website}`} target="_blank" rel="noopener noreferrer" style={{ color: "#2563eb" }}>{contactInfo.website}</a>} fontSize={contactFS} padding="13px 16px" />
                <ContactRow icon={<LocationIcon size={iconSize} color="#555" />} content={contactInfo.address} fontSize={contactFS} padding="13px 16px" />
              </div>
              <div style={{ margin: `${pad}px ${pad}px 0`, height: 1, background: "#eee" }} />
              <div style={{ padding: `16px ${pad}px`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: statFont, color: "#888" }}>{t('supplierProfileInfo.minimumOrder')}</span>
                <span style={{ fontSize: statFont, fontWeight: 700, color: "#111" }}>${minimumOrder.toFixed(2)}</span>
              </div>
              <div style={{ margin: `0 ${pad}px`, height: 1, background: "#eee" }} />
              <div style={{ padding: `12px ${pad}px 8px` }}>
                <DeliveryTable deliveryDays={deliverySchedule} fontSize={14}
                  labelDay={t('supplierProfileInfo.delivery.days')} labelCutoff={t('supplierProfileInfo.delivery.cutoff')} />
              </div>
              <div style={{ margin: `0 ${pad}px`, height: 1, background: "#eee" }} />
              <div style={{ padding: `16px ${pad}px`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: statFont, color: "#888" }}>{t('supplierProfileInfo.deliveryFees')}</span>
                <span style={{ fontSize: statFont, fontWeight: 700, color: "#111" }}>${deliveryFee.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
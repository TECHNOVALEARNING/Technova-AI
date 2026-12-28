import type { CSSProperties, ReactNode } from "react";
import { B, Bar, Eyebrow, H, Img, Page, f, lines, type Layout, type V } from "./design-kit";
import type { Palette } from "./designs";

// Original TechNova layouts for the six print formats added for the admin's own templates: posters (A3), restaurant
// menus, letterheads, diplomas (A4 landscape), decorative borders and « Autres » (notice, gift vouchers, programme).
// Same rules as designs.tsx: solid colours, borders and picture slots only, so templateToDoc can turn every piece
// into an editable element. Sample texts are French, local and meant to be replaced.

const A4 = { w: 794, h: 1123 };
const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });
const col = (gap: number, extra: CSSProperties = {}): CSSProperties => ({ display: "flex", flexDirection: "column", gap, ...extra });

// ---------- Posters (A3, 842 × 1191) ----------
const posterFields = [
  f("photo", "Photo (facultatif)", "", "image"), f("kicker", "Petit titre", "Concert live"), f("title", "Titre", "Nuit de l'Afrobeat"),
  f("subtitle", "Sous-titre", "Avec Les Voix du Golfe et DJ Kora"), f("date", "Date", "Samedi 14 mars 2027"), f("time", "Heure", "20 h"),
  f("place", "Lieu", "Palais des Congrès, Cotonou"), f("price", "Prix / entrée", "Entrée : 5 000 F CFA"),
  f("info", "Infos pratiques", "Réservations : +229 01 00 00 00 · billets sur place et sur WhatsApp", "long", 200),
];
function poster(variant: "event" | "type") {
  return (v: V, p: Palette) => {
    const W = 842, Hh = 1191, pad = 64;
    if (variant === "type") return <Page w={W} h={Hh} p={p} style={{ background: p.accent }}>
      <div style={abs({ left: pad, right: pad, top: pad, height: 1, background: p.bg })} />
      <p style={{ ...B(p, 18, { color: p.bg, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase" }), ...abs({ left: pad, top: pad + 22 }) }}>{v["kicker"]}</p>
      <h1 style={{ ...H(p, 118, { color: p.bg, lineHeight: 0.98 }), ...abs({ left: pad, right: pad, top: 190 }) }}>{v["title"]}</h1>
      <p style={{ ...B(p, 30, { color: p.bg }), ...abs({ left: pad, right: pad, top: 560 }) }}>{v["subtitle"]}</p>
      <div style={abs({ left: pad, right: pad, top: 720, display: "flex", gap: 0, background: p.bg, borderRadius: 18 })}>
        {[["Date", v["date"]], ["Heure", v["time"]], ["Lieu", v["place"]]].map(([k, t], i) => <div key={k} style={col(8, { flex: i === 2 ? 1.6 : 1, padding: "26px 28px", borderLeft: i ? `1px solid ${p.line}` : undefined })}>
          <Eyebrow p={p} size={12}>{k}</Eyebrow><p style={B(p, 21, { color: p.ink, fontWeight: 700, lineHeight: 1.3 })}>{t}</p>
        </div>)}
      </div>
      <p style={{ ...H(p, 40, { color: p.bg }), ...abs({ left: pad, right: pad, top: 900 }) }}>{v["price"]}</p>
      <p style={{ ...B(p, 18, { color: p.bg }), ...abs({ left: pad, right: pad, bottom: pad }) }}>{v["info"]}</p>
    </Page>;
    return <Page w={W} h={Hh} p={p}>
      <Img src={v["photo"] ?? ""} p={p} style={abs({ left: 0, right: 0, top: 0, height: 560 })} label="Votre photo" />
      <div style={abs({ left: pad, top: 520, padding: "12px 24px", background: p.accent, borderRadius: 999 })}><p style={B(p, 18, { color: p.bg, fontWeight: 700 })}>{v["kicker"]}</p></div>
      <div style={abs({ left: pad, right: pad, top: 610, ...col(18) })}>
        <h1 style={H(p, 84)}>{v["title"]}</h1><p style={B(p, 28)}>{v["subtitle"]}</p>
      </div>
      <div style={abs({ left: pad, right: pad, top: 880, display: "flex", gap: 20 })}>
        <div style={col(6, { flex: 1, padding: 24, background: p.soft, borderRadius: 16 })}><Eyebrow p={p} size={12}>Quand</Eyebrow><p style={B(p, 22, { color: p.ink, fontWeight: 700 })}>{v["date"]}</p><p style={B(p, 18)}>{v["time"]}</p></div>
        <div style={col(6, { flex: 1.3, padding: 24, background: p.soft, borderRadius: 16 })}><Eyebrow p={p} size={12}>Où</Eyebrow><p style={B(p, 22, { color: p.ink, fontWeight: 700 })}>{v["place"]}</p><p style={B(p, 18)}>{v["price"]}</p></div>
      </div>
      <p style={{ ...B(p, 17), ...abs({ left: pad, right: pad, bottom: 48, borderTop: `1px solid ${p.line}`, paddingTop: 16 }) }}>{v["info"]}</p>
    </Page>;
  };
}
const promoFields = [
  f("photo", "Photo du produit", "", "image"), f("kicker", "Petit titre", "Soldes de saison"), f("badge", "Réduction", "-30 %"),
  f("title", "Titre", "Toute la collection wax"), f("text", "Texte", "Robes, chemises et ensembles en pagne, coupes modernes, du S au XXL. Retouches offertes pendant les soldes.", "long", 240),
  f("validity", "Validité", "Du 1er au 15 mars 2027"), f("place", "Adresse", "Boutique Awa · Marché Dantokpa, Cotonou"),
  f("cta", "Appel à l'action", "Commandez sur WhatsApp : +229 01 00 00 00"),
];
function posterPromo(v: V, p: Palette) {
  const W = 842, Hh = 1191, pad = 64;
  return <Page w={W} h={Hh} p={p}>
    <div style={abs({ left: 0, right: 0, top: 0, height: 640, background: p.soft })} />
    <Img src={v["photo"] ?? ""} p={p} style={abs({ left: pad, right: 300, top: pad, height: 560, borderRadius: 24 })} label="Photo du produit" />
    <div style={abs({ right: 48, top: 140, width: 260, height: 260, borderRadius: 999, background: p.accent, display: "flex", alignItems: "center", justifyContent: "center" })}>
      <p style={H(p, 76, { color: p.bg, textAlign: "center" })}>{v["badge"]}</p>
    </div>
    <div style={abs({ left: pad, right: pad, top: 690, ...col(18) })}>
      <Eyebrow p={p} size={16}>{v["kicker"]}</Eyebrow><h1 style={H(p, 72)}>{v["title"]}</h1><p style={B(p, 22)}>{v["text"]}</p>
      <p style={B(p, 22, { color: p.ink, fontWeight: 700 })}>{v["validity"]}</p>
    </div>
    <div style={abs({ left: 0, right: 0, bottom: 0, height: 150, background: p.ink, ...col(8, { justifyContent: "center", padding: `0 ${pad}px` }) })}>
      <p style={B(p, 24, { color: p.bg, fontWeight: 700 })}>{v["cta"]}</p><p style={B(p, 18, { color: p.bg })}>{v["place"]}</p>
    </div>
  </Page>;
}

// ---------- Restaurant menus (A4) ----------
const menuFields = [
  f("photo", "Photo (facultatif)", "", "image"), f("name", "Nom du restaurant", "Chez Awa"), f("tagline", "Accroche", "Cuisine béninoise · depuis 2012"),
  f("s1", "Section 1", "Entrées"),
  f("s1Items", "Plats de la section 1 (Nom | prix | description)", "Salade d'avocat | 1 500 F | Avocat, tomate, oignon, vinaigrette citron\nAkassa et friture | 2 000 F | Petite portion, piment à part\nSoupe de poisson | 2 500 F | Bouillon épicé du jour", "long"),
  f("s2", "Section 2", "Plats"),
  f("s2Items", "Plats de la section 2 (Nom | prix | description)", "Attiéké poisson braisé | 3 500 F | Capitaine braisé, alloco, sauce tomate\nPoulet yassa | 4 000 F | Oignons confits, citron, riz blanc\nAmiwo au poulet | 3 000 F | Pâte rouge, poulet sauté\nSauce gombo et pâte | 2 500 F | Viande ou poisson au choix", "long"),
  f("s3", "Section 3", "Desserts et boissons"),
  f("s3Items", "Plats de la section 3 (Nom | prix | description)", "Salade de fruits | 1 000 F | Mangue, ananas, papaye\nJus de bissap | 700 F | Maison, servi frais\nCafé Touba | 500 F | Épicé au poivre de Guinée", "long"),
  f("formula", "Formule", "Formule midi"), f("formulaPrice", "Prix de la formule", "5 000 F"), f("formulaText", "Détail de la formule", "Entrée + plat + boisson, du lundi au vendredi"),
  f("info", "Infos pratiques", "Ouvert tous les jours · 11 h – 23 h · Haie Vive, Cotonou · +229 01 00 00 00", "long", 200),
];
const dishes = (t: string) => lines(t).map((l) => { const [name = "", price = "", desc = ""] = l.split("|").map((x) => x.trim()); return { name, price, desc }; });
function MenuSection({ p, title, items, width, size = 1, center = false }: { p: Palette; title: string; items: string; width: number; size?: number; center?: boolean }) {
  return <div style={col(14 * size, { width })}>
    <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: center ? "center" : "flex-start" }}>
      {center && <div style={{ width: 40, height: 1, background: p.accent }} />}
      <h2 style={H(p, 26 * size, { color: p.accent })}>{title}</h2>
      <div style={{ flex: center ? undefined : 1, width: center ? 40 : undefined, height: 1, background: p.accent }} />
    </div>
    {dishes(items).slice(0, 6).map((d, i) => <div key={i} style={col(3)}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
        <p style={B(p, 17 * size, { color: p.ink, fontWeight: 700 })}>{d.name}</p>
        <div style={{ flex: 1, borderBottom: `1px solid ${p.line}`, marginBottom: 5 }} />
        <p style={B(p, 17 * size, { color: p.ink, fontWeight: 700 })}>{d.price}</p>
      </div>
      {d.desc && <p style={B(p, 13.5 * size)}>{d.desc}</p>}
    </div>)}
  </div>;
}
function menu(variant: "classic" | "photo" | "board") {
  return (v: V, p: Palette) => {
    const { w: W, h: Hh } = A4;
    if (variant === "photo") return <Page w={W} h={Hh} p={p}>
      <Img src={v["photo"] ?? ""} p={p} style={abs({ left: 0, top: 0, width: 270, height: Hh })} label="Photo du plat" />
      <div style={abs({ left: 310, right: 48, top: 56, ...col(6) })}>
        <h1 style={H(p, 46)}>{v["name"]}</h1><p style={B(p, 15)}>{v["tagline"]}</p>
      </div>
      <div style={abs({ left: 310, right: 48, top: 190, ...col(34) })}>
        <MenuSection p={p} title={v["s1"] ?? ""} items={v["s1Items"] ?? ""} width={436} size={0.92} />
        <MenuSection p={p} title={v["s2"] ?? ""} items={v["s2Items"] ?? ""} width={436} size={0.92} />
        <MenuSection p={p} title={v["s3"] ?? ""} items={v["s3Items"] ?? ""} width={436} size={0.92} />
      </div>
      <p style={{ ...B(p, 12.5), ...abs({ left: 310, right: 48, bottom: 36, borderTop: `1px solid ${p.line}`, paddingTop: 10 }) }}>{v["info"]}</p>
    </Page>;
    if (variant === "board") return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 0, right: 0, top: 0, height: 200, background: p.ink, ...col(8, { alignItems: "center", justifyContent: "center" }) })}>
        <h1 style={H(p, 52, { color: p.bg, textAlign: "center" })}>{v["name"]}</h1><p style={B(p, 16, { color: p.bg, letterSpacing: "0.14em", textTransform: "uppercase" })}>{v["tagline"]}</p>
      </div>
      <div style={abs({ left: 56, right: 56, top: 248, display: "flex", gap: 44 })}>
        <MenuSection p={p} title={v["s1"] ?? ""} items={v["s1Items"] ?? ""} width={319} size={0.9} />
        <MenuSection p={p} title={v["s2"] ?? ""} items={v["s2Items"] ?? ""} width={319} size={0.9} />
      </div>
      <div style={abs({ left: 56, width: 319, top: 580 })}><MenuSection p={p} title={v["s3"] ?? ""} items={v["s3Items"] ?? ""} width={319} size={0.9} /></div>
      <div style={abs({ left: 419, right: 56, top: 592, padding: 28, border: `2px solid ${p.accent}`, borderRadius: 18, ...col(10, { alignItems: "center", textAlign: "center" }) })}>
        <Eyebrow p={p} size={12}>{v["formula"]}</Eyebrow><p style={H(p, 54, { color: p.accent })}>{v["formulaPrice"]}</p><p style={B(p, 14.5)}>{v["formulaText"]}</p>
      </div>
      <p style={{ ...B(p, 13, { textAlign: "center" }), ...abs({ left: 56, right: 56, bottom: 40 }) }}>{v["info"]}</p>
    </Page>;
    return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 28, right: 28, top: 28, bottom: 28, border: `1px solid ${p.accent}` })} />
      <div style={abs({ left: 80, right: 80, top: 78, ...col(10, { alignItems: "center", textAlign: "center" }) })}>
        <Eyebrow p={p} size={12}>Menu</Eyebrow><h1 style={H(p, 56)}>{v["name"]}</h1><p style={B(p, 15)}>{v["tagline"]}</p>
      </div>
      <div style={abs({ left: 110, right: 110, top: 232, ...col(26) })}>
        <MenuSection p={p} title={v["s1"] ?? ""} items={v["s1Items"] ?? ""} width={574} center />
        <MenuSection p={p} title={v["s2"] ?? ""} items={v["s2Items"] ?? ""} width={574} center />
        <MenuSection p={p} title={v["s3"] ?? ""} items={v["s3Items"] ?? ""} width={574} center />
      </div>
      <p style={{ ...B(p, 12.5, { textAlign: "center" }), ...abs({ left: 80, right: 80, bottom: 44 }) }}>{v["info"]}</p>
    </Page>;
  };
}

// ---------- Letterheads (A4) ----------
const letterheadFields = [
  f("initials", "Initiales du logo", "AK", "text", 4), f("company", "Nom de l'entreprise", "Atelier Kora"), f("activity", "Activité", "Design graphique et impression"),
  f("address", "Adresse", "Lot 214, Fidjrossè · Cotonou, Bénin"), f("phone", "Téléphone", "+229 01 00 00 00"), f("email", "E-mail", "contact@atelierkora.bj"),
  f("web", "Site web", "www.atelierkora.bj"), f("legal", "Mentions légales", "RCCM RB/COT/24 B 1234 · IFU 3202400000000"),
  f("date", "Lieu et date", "Cotonou, le 12 janvier 2027"), f("recipient", "Destinataire", "Madame Koffi\nDirectrice, Société Bénin Export\nCotonou", "long", 200),
  f("subject", "Objet", "Objet : proposition de partenariat"),
  f("body", "Texte de la lettre", "Madame,\n\nNous faisons suite à notre échange du 5 janvier et vous remercions de l'intérêt porté à nos services. Vous trouverez ci-joint notre proposition pour la conception et l'impression de vos supports de communication pour l'année 2027.\n\nNotre équipe reste à votre disposition pour en discuter de vive voix et adapter l'offre à vos besoins.\n\nVeuillez agréer, Madame, l'expression de nos salutations distinguées.", "long", 1600),
  f("signature", "Signature", "Awa Mensah\nGérante", "long", 120),
];
function LetterBody({ v, p, left, right, top }: { v: V; p: Palette; left: number; right: number; top: number }) {
  return <div style={abs({ left, right, top, ...col(22) })}>
    <p style={B(p, 13.5, { textAlign: "right", color: p.ink })}>{v["date"]}</p>
    <p style={B(p, 13.5, { color: p.ink, whiteSpace: "pre-line", marginLeft: "52%" })}>{v["recipient"]}</p>
    <p style={B(p, 14, { color: p.ink, fontWeight: 700 })}>{v["subject"]}</p>
    <p style={B(p, 13.5, { color: p.ink, whiteSpace: "pre-line", lineHeight: 1.65 })}>{v["body"]}</p>
    <p style={B(p, 13.5, { color: p.ink, whiteSpace: "pre-line", fontWeight: 600, marginLeft: "52%" })}>{v["signature"]}</p>
  </div>;
}
const Monogram = ({ p, v, size, invert = false }: { p: Palette; v: V; size: number; invert?: boolean }) =>
  <div style={{ width: size, height: size, borderRadius: size * 0.22, background: invert ? p.bg : p.accent, display: "flex", alignItems: "center", justifyContent: "center" }}>
    <p style={H(p, size * 0.42, { color: invert ? p.accent : p.bg, textAlign: "center" })}>{v["initials"]}</p>
  </div>;
function letterhead(variant: "classic" | "band" | "centered") {
  return (v: V, p: Palette) => {
    const { w: W, h: Hh } = A4;
    const contact = [v["address"], v["phone"], v["email"], v["web"]].filter(Boolean);
    if (variant === "band") return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 0, top: 0, bottom: 0, width: 22, background: p.accent })} />
      <div style={abs({ left: 22, right: 0, top: 0, height: 150, background: p.soft })} />
      <div style={abs({ left: 70, top: 44, display: "flex", alignItems: "center", gap: 18 })}>
        <Monogram p={p} v={v} size={62} />
        <div style={col(2)}><p style={H(p, 26)}>{v["company"]}</p><p style={B(p, 13)}>{v["activity"]}</p></div>
      </div>
      <LetterBody v={v} p={p} left={70} right={60} top={200} />
      <div style={abs({ left: 70, right: 60, bottom: 42, display: "flex", gap: 20, borderTop: `1px solid ${p.line}`, paddingTop: 14 })}>
        {[[v["address"], v["legal"]], [v["phone"], v["email"]], [v["web"], ""]].map(([a, b], i) => <div key={i} style={col(2, { flex: i === 0 ? 1.7 : 1 })}><p style={B(p, 10.5, { color: p.ink })}>{a}</p><p style={B(p, 10.5)}>{b}</p></div>)}
      </div>
    </Page>;
    if (variant === "centered") return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 0, right: 0, top: 0, height: 10, background: p.accent })} />
      <div style={abs({ left: 60, right: 60, top: 46, ...col(6, { alignItems: "center", textAlign: "center" }) })}>
        <p style={H(p, 30, { letterSpacing: "0.04em" })}>{v["company"]}</p><Bar p={p} w={36} h={2} /><p style={B(p, 12.5, { letterSpacing: "0.14em", textTransform: "uppercase" })}>{v["activity"]}</p>
      </div>
      <LetterBody v={v} p={p} left={72} right={72} top={190} />
      <div style={abs({ left: 60, right: 60, bottom: 40, ...col(4, { alignItems: "center", textAlign: "center", borderTop: `1px solid ${p.line}`, paddingTop: 12 }) })}>
        <p style={B(p, 10.5, { color: p.ink })}>{contact.join("  ·  ")}</p><p style={B(p, 10)}>{v["legal"]}</p>
      </div>
    </Page>;
    return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 60, right: 60, top: 48, display: "flex", alignItems: "center", gap: 16 })}>
        <Monogram p={p} v={v} size={56} />
        <div style={col(2, { flex: 1 })}><p style={H(p, 24)}>{v["company"]}</p><p style={B(p, 12.5)}>{v["activity"]}</p></div>
        <div style={col(2, { alignItems: "flex-end", textAlign: "right" })}>{contact.map((c, i) => <p key={i} style={B(p, 11, { color: i ? p.muted : p.ink })}>{c}</p>)}</div>
      </div>
      <div style={abs({ left: 60, right: 60, top: 128, height: 2, background: p.accent })} />
      <LetterBody v={v} p={p} left={60} right={60} top={170} />
      <p style={{ ...B(p, 10, { textAlign: "center" }), ...abs({ left: 60, right: 60, bottom: 36, borderTop: `1px solid ${p.line}`, paddingTop: 10 }) }}>{v["legal"]}</p>
    </Page>;
  };
}

// ---------- Diplomas and certificates (A4 landscape, 1123 × 794) ----------
const diplomaFields = [
  f("org", "Organisme", "Centre de formation Campus Plus"), f("seal", "Initiales du sceau", "CP", "text", 4), f("kind", "Type de document", "Diplôme"),
  f("title", "Titre", "Certificat de réussite"), f("intro", "Formule", "Décerné à"), f("name", "Nom du lauréat", "Fifamè Adjovi"),
  f("text", "Motif", "pour avoir suivi avec succès la formation « Marketing digital et vente en ligne » (120 heures) et obtenu la mention Très bien.", "long", 320),
  f("date", "Lieu et date", "Fait à Cotonou, le 30 juin 2027"), f("number", "Numéro", "N° 2027-0142"),
  f("sign1", "Signataire 1", "Koffi Agbo\nDirecteur", "long", 80), f("sign2", "Signataire 2", "Mariam Sanni\nResponsable pédagogique", "long", 80),
];
const Seal = ({ p, v, size }: { p: Palette; v: V; size: number }) =>
  <div style={{ width: size, height: size, borderRadius: 999, border: `3px solid ${p.accent}`, display: "flex", alignItems: "center", justifyContent: "center", background: p.bg }}>
    <div style={{ width: size - 22, height: size - 22, borderRadius: 999, border: `1px solid ${p.accent}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <p style={H(p, size * 0.3, { color: p.accent, textAlign: "center" })}>{v["seal"]}</p>
    </div>
  </div>;
const Signature = ({ p, text, width }: { p: Palette; text: string; width: number }) =>
  <div style={col(8, { width, alignItems: "center", textAlign: "center" })}><div style={{ width, height: 1, background: p.ink }} /><p style={B(p, 13.5, { color: p.ink, whiteSpace: "pre-line" })}>{text}</p></div>;
function diploma(variant: "classic" | "modern" | "attestation") {
  return (v: V, p: Palette) => {
    const W = 1123, Hh = 794;
    if (variant === "modern") return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 0, top: 0, bottom: 0, width: 320, background: p.accent, ...col(24, { alignItems: "center", justifyContent: "center", padding: 40 }) })}>
        <Seal p={{ ...p, accent: p.bg, bg: p.accent }} v={v} size={150} />
        <p style={H(p, 24, { color: p.bg, textAlign: "center" })}>{v["org"]}</p>
        <p style={B(p, 13, { color: p.bg })}>{v["number"]}</p>
      </div>
      <div style={abs({ left: 390, right: 80, top: 100, ...col(18) })}>
        <Eyebrow p={p} size={14}>{v["kind"]}</Eyebrow><h1 style={H(p, 52)}>{v["title"]}</h1>
        <p style={B(p, 17)}>{v["intro"]}</p><p style={H(p, 46, { color: p.accent })}>{v["name"]}</p>
        <p style={B(p, 17, { color: p.ink, lineHeight: 1.6 })}>{v["text"]}</p><p style={B(p, 15)}>{v["date"]}</p>
      </div>
      <div style={abs({ left: 390, right: 80, bottom: 70, display: "flex", justifyContent: "space-between" })}>
        <Signature p={p} text={v["sign1"] ?? ""} width={240} /><Signature p={p} text={v["sign2"] ?? ""} width={240} />
      </div>
    </Page>;
    if (variant === "attestation") return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 0, right: 0, top: 0, height: 150, background: p.soft })} />
      <div style={abs({ left: 70, right: 70, top: 46, display: "flex", alignItems: "center", gap: 18 })}>
        <Seal p={p} v={v} size={70} /><p style={H(p, 24, { flex: 1 })}>{v["org"]}</p><p style={B(p, 13)}>{v["number"]}</p>
      </div>
      <div style={abs({ left: 120, right: 120, top: 200, ...col(16, { alignItems: "center", textAlign: "center" }) })}>
        <Eyebrow p={p} size={14}>{v["kind"]}</Eyebrow><h1 style={H(p, 48)}>{v["title"]}</h1><Bar p={p} w={60} h={3} />
        <p style={B(p, 17)}>{v["intro"]}</p><p style={H(p, 42)}>{v["name"]}</p>
        <p style={B(p, 17, { color: p.ink, lineHeight: 1.6, maxWidth: 760 })}>{v["text"]}</p><p style={B(p, 15)}>{v["date"]}</p>
      </div>
      <div style={abs({ left: 160, right: 160, bottom: 64, display: "flex", justifyContent: "space-between" })}>
        <Signature p={p} text={v["sign1"] ?? ""} width={250} /><Signature p={p} text={v["sign2"] ?? ""} width={250} />
      </div>
    </Page>;
    return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 26, right: 26, top: 26, bottom: 26, border: `4px solid ${p.accent}` })} />
      <div style={abs({ left: 40, right: 40, top: 40, bottom: 40, border: `1px solid ${p.accent}` })} />
      <div style={abs({ left: 120, right: 120, top: 86, ...col(14, { alignItems: "center", textAlign: "center" }) })}>
        <p style={B(p, 15, { color: p.ink, letterSpacing: "0.2em", textTransform: "uppercase", fontWeight: 600 })}>{v["org"]}</p>
        <h1 style={H(p, 64, { letterSpacing: "0.06em", textTransform: "uppercase", color: p.accent })}>{v["kind"]}</h1>
        <p style={H(p, 26, { fontWeight: 500 })}>{v["title"]}</p>
        <p style={B(p, 17, { marginTop: 8 })}>{v["intro"]}</p><p style={H(p, 50)}>{v["name"]}</p>
        <div style={{ width: 360, height: 1, background: p.line }} />
        <p style={B(p, 17, { color: p.ink, lineHeight: 1.6, maxWidth: 760 })}>{v["text"]}</p><p style={B(p, 15)}>{v["date"]}</p>
      </div>
      <div style={abs({ left: 110, bottom: 84 })}><Signature p={p} text={v["sign1"] ?? ""} width={240} /></div>
      <div style={abs({ left: (W - 120) / 2, bottom: 76 })}><Seal p={p} v={v} size={120} /></div>
      <div style={abs({ right: 110, bottom: 84 })}><Signature p={p} text={v["sign2"] ?? ""} width={240} /></div>
      <p style={{ ...B(p, 11), ...abs({ right: 64, top: 52 }) }}>{v["number"]}</p>
    </Page>;
  };
}

// ---------- Decorative borders (A4): a framed page to write anything on ----------
const borderFields = [
  f("kicker", "Petit titre", "Bienvenue"), f("title", "Titre", "Mot d'accueil"),
  f("text", "Texte", "Chers invités,\n\nNous sommes heureux de vous accueillir aujourd'hui. Cette journée a été préparée avec soin pour que chacun puisse partager, apprendre et passer un bon moment ensemble.\n\nMerci de votre présence et excellente journée à tous.", "long", 1400),
  f("signature", "Signature", "Le comité d'organisation", "text", 80),
];
function BorderContent({ v, p, inset }: { v: V; p: Palette; inset: number }) {
  return <div style={abs({ left: inset, right: inset, top: inset + 40, bottom: inset + 40, ...col(18, { alignItems: "center", textAlign: "center" }) })}>
    <Eyebrow p={p} size={13}>{v["kicker"]}</Eyebrow><h1 style={H(p, 46)}>{v["title"]}</h1><Bar p={p} w={48} h={2} />
    <p style={B(p, 16, { color: p.ink, whiteSpace: "pre-line", lineHeight: 1.7, textAlign: "left", width: "100%" })}>{v["text"]}</p>
    <p style={B(p, 15, { color: p.ink, fontWeight: 600, fontStyle: "italic", alignSelf: "flex-end" })}>{v["signature"]}</p>
  </div>;
}
function border(variant: "double" | "kente" | "corners") {
  return (v: V, p: Palette) => {
    const { w: W, h: Hh } = A4;
    if (variant === "kente") {
      // A woven band of alternating blocks (accent / ink / soft) around the page, kente-inspired, drawn by TechNova.
      const s = 30, cols = Math.round(W / s), rows = Math.round(Hh / s), sx = W / cols, sy = Hh / rows;
      const colour = (i: number) => [p.accent, p.ink, p.soft, p.accent, p.line][i % 5]!;
      const blocks: ReactNode[] = [];
      for (let i = 0; i < cols; i++) { blocks.push(<div key={`t${i}`} style={abs({ left: i * sx, top: 0, width: sx, height: s, background: colour(i) })} />); blocks.push(<div key={`b${i}`} style={abs({ left: i * sx, top: Hh - s, width: sx, height: s, background: colour(i + 2) })} />); }
      for (let j = 1; j < rows - 1; j++) { blocks.push(<div key={`l${j}`} style={abs({ left: 0, top: j * sy, width: s, height: sy, background: colour(j + 1) })} />); blocks.push(<div key={`r${j}`} style={abs({ left: W - s, top: j * sy, width: s, height: sy, background: colour(j + 3) })} />); }
      return <Page w={W} h={Hh} p={p}>{blocks}
        <div style={abs({ left: s + 14, right: s + 14, top: s + 14, bottom: s + 14, border: `1px solid ${p.accent}` })} />
        <BorderContent v={v} p={p} inset={s + 60} />
      </Page>;
    }
    if (variant === "corners") {
      const c = 90, t = 4, m = 36;
      const corner = (k: string, st: CSSProperties) => <div key={k} style={abs({ width: c, height: c, ...st })} />;
      return <Page w={W} h={Hh} p={p}>
        {corner("tl", { left: m, top: m, borderTop: `${t}px solid ${p.accent}`, borderLeft: `${t}px solid ${p.accent}` })}
        {corner("tr", { right: m, top: m, borderTop: `${t}px solid ${p.accent}`, borderRight: `${t}px solid ${p.accent}` })}
        {corner("bl", { left: m, bottom: m, borderBottom: `${t}px solid ${p.accent}`, borderLeft: `${t}px solid ${p.accent}` })}
        {corner("br", { right: m, bottom: m, borderBottom: `${t}px solid ${p.accent}`, borderRight: `${t}px solid ${p.accent}` })}
        <div style={abs({ left: m + 18, right: m + 18, top: m + 18, bottom: m + 18, border: `1px solid ${p.line}` })} />
        {[[W / 2 - 6, m + 12], [W / 2 - 6, Hh - m - 24]].map(([x, y], i) => <div key={i} style={abs({ left: x, top: y, width: 12, height: 12, borderRadius: 999, background: p.accent })} />)}
        <BorderContent v={v} p={p} inset={100} />
      </Page>;
    }
    return <Page w={W} h={Hh} p={p}>
      <div style={abs({ left: 30, right: 30, top: 30, bottom: 30, border: `6px solid ${p.accent}` })} />
      <div style={abs({ left: 46, right: 46, top: 46, bottom: 46, border: `1px solid ${p.accent}` })} />
      {[[30, 30], [W - 66, 30], [30, Hh - 66], [W - 66, Hh - 66]].map(([x, y], i) => <div key={i} style={abs({ left: x, top: y, width: 36, height: 36, background: p.accent })} />)}
      {[[39, 39], [W - 57, 39], [39, Hh - 57], [W - 57, Hh - 57]].map(([x, y], i) => <div key={`d${i}`} style={abs({ left: x, top: y, width: 18, height: 18, background: p.bg })} />)}
      <BorderContent v={v} p={p} inset={96} />
    </Page>;
  };
}

// ---------- Others (A4): notice, gift vouchers, event programme ----------
const noticeFields = [
  f("org", "Organisation", "Atelier Kora"), f("kicker", "Type", "Note d'information"), f("title", "Titre", "Fermeture exceptionnelle"),
  f("text", "Texte", "Chers clients,\n\nNotre boutique sera exceptionnellement fermée du lundi 3 au mercredi 5 mars 2027 pour inventaire. Les commandes passées sur WhatsApp seront livrées dès le jeudi 6 mars.\n\nNous vous remercions de votre compréhension.", "long", 1200),
  f("highlight", "Information à retenir", "Réouverture le jeudi 6 mars à 8 h"), f("date", "Date", "Cotonou, le 20 février 2027"), f("signature", "Signature", "La direction"),
];
function notice(v: V, p: Palette) {
  const { w: W, h: Hh } = A4;
  return <Page w={W} h={Hh} p={p}>
    <div style={abs({ left: 0, right: 0, top: 0, height: 260, background: p.accent })} />
    <p style={{ ...B(p, 14, { color: p.bg, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase" }), ...abs({ left: 64, top: 56 }) }}>{v["org"]}</p>
    <div style={abs({ left: 64, right: 64, top: 110, ...col(10) })}>
      <p style={B(p, 15, { color: p.bg })}>{v["kicker"]}</p><h1 style={H(p, 52, { color: p.bg })}>{v["title"]}</h1>
    </div>
    <p style={{ ...B(p, 17, { color: p.ink, whiteSpace: "pre-line", lineHeight: 1.7 }), ...abs({ left: 64, right: 64, top: 310 }) }}>{v["text"]}</p>
    <div style={abs({ left: 64, right: 64, top: 700, padding: "26px 30px", background: p.soft, borderLeft: `6px solid ${p.accent}`, borderRadius: 8 })}>
      <p style={H(p, 26)}>{v["highlight"]}</p>
    </div>
    <div style={abs({ left: 64, right: 64, bottom: 80, display: "flex", justifyContent: "space-between", alignItems: "flex-end" })}>
      <p style={B(p, 14)}>{v["date"]}</p><p style={B(p, 16, { color: p.ink, fontWeight: 700 })}>{v["signature"]}</p>
    </div>
  </Page>;
}
const voucherFields = [
  f("shop", "Boutique", "Boutique Awa"), f("title", "Titre", "Bon cadeau"), f("value", "Valeur", "10 000 F CFA"),
  f("text", "Conditions", "Valable sur toute la boutique, en une seule fois. Non remboursable."), f("validity", "Validité", "Valable jusqu'au 31 décembre 2027"),
  f("contact", "Contact", "Marché Dantokpa, Cotonou · +229 01 00 00 00"), f("code", "Préfixe des numéros", "BC-2027-"),
];
function vouchers(v: V, p: Palette) {
  const { w: W, h: Hh } = A4;
  const hgt = 320, gap = 36, top0 = (Hh - 3 * hgt - 2 * gap) / 2;
  return <Page w={W} h={Hh} p={p}>
    {[0, 1, 2].map((i) => { const y = top0 + i * (hgt + gap); return <div key={i}>
      <div style={abs({ left: 48, right: 48, top: y, height: hgt, border: `2px solid ${p.accent}`, borderRadius: 18, background: p.surface })} />
      <div style={abs({ left: 48, top: y, width: 230, height: hgt, background: p.accent, borderRadius: "18px 0 0 18px", ...col(8, { alignItems: "center", justifyContent: "center", textAlign: "center", padding: 20 }) })}>
        <p style={B(p, 13, { color: p.bg, letterSpacing: "0.16em", textTransform: "uppercase", fontWeight: 700 })}>{v["title"]}</p>
        <p style={H(p, 40, { color: p.bg, textAlign: "center" })}>{v["value"]}</p>
      </div>
      <div style={abs({ left: 310, right: 80, top: y + 40, ...col(12) })}>
        <p style={H(p, 30)}>{v["shop"]}</p><p style={B(p, 15)}>{v["text"]}</p><p style={B(p, 14, { color: p.ink, fontWeight: 600 })}>{v["validity"]}</p>
      </div>
      <div style={abs({ left: 310, right: 80, top: y + hgt - 78, display: "flex", justifyContent: "space-between", borderTop: `1px solid ${p.line}`, paddingTop: 14 })}>
        <p style={B(p, 12.5)}>{v["contact"]}</p><p style={B(p, 12.5, { color: p.accent, fontWeight: 700 })}>{`${v["code"] ?? ""}${String(i + 1).padStart(3, "0")}`}</p>
      </div>
    </div>; })}
  </Page>;
}
const programmeFields = [
  f("kicker", "Petit titre", "Programme"), f("title", "Titre", "Journée de l'entrepreneuriat"), f("date", "Date et lieu", "Jeudi 22 avril 2027 · Chambre de commerce, Cotonou"),
  f("items", "Déroulé (heure | titre | détail)", "08:30 | Accueil des participants | Hall principal, café offert\n09:00 | Ouverture officielle | Mot du président\n09:30 | Conférence : vendre en ligne en Afrique de l'Ouest | Paiement Mobile Money, livraison\n11:00 | Ateliers pratiques | Trois salles au choix\n13:00 | Déjeuner | Jardin\n14:30 | Table ronde : financer son projet | Banques, tontines, investisseurs\n16:30 | Remise des prix et clôture | Salle plénière", "long", 1400),
  f("info", "Infos pratiques", "Inscription gratuite sur WhatsApp : +229 01 00 00 00", "long", 200),
];
function programme(v: V, p: Palette) {
  const { w: W, h: Hh } = A4;
  const rows = lines(v["items"] ?? "").slice(0, 9).map((l) => { const [time = "", title = "", detail = ""] = l.split("|").map((x) => x.trim()); return { time, title, detail }; });
  return <Page w={W} h={Hh} p={p}>
    <div style={abs({ left: 64, right: 64, top: 70, ...col(12) })}>
      <Eyebrow p={p} size={14}>{v["kicker"]}</Eyebrow><h1 style={H(p, 48)}>{v["title"]}</h1><p style={B(p, 17)}>{v["date"]}</p>
    </div>
    <div style={abs({ left: 64, right: 64, top: 270, ...col(0) })}>
      {rows.map((r, i) => <div key={i} style={{ display: "flex", gap: 24, padding: "16px 0", borderTop: `1px solid ${p.line}` }}>
        <p style={B(p, 17, { width: 80, color: p.accent, fontWeight: 700 })}>{r.time}</p>
        <div style={col(4, { flex: 1 })}><p style={B(p, 17, { color: p.ink, fontWeight: 700 })}>{r.title}</p>{r.detail && <p style={B(p, 14)}>{r.detail}</p>}</div>
      </div>)}
    </div>
    <div style={abs({ left: 64, right: 64, bottom: 60, padding: "20px 26px", background: p.soft, borderRadius: 14 })}><p style={B(p, 15, { color: p.ink, fontWeight: 600 })}>{v["info"]}</p></div>
  </Page>;
}

export const PRINT_LAYOUTS: Layout[] = [
  { id: "poster-event", format: "poster", fr: "Affiche événement", en: "Event poster", pages: 1, fields: posterFields, render: poster("event") },
  { id: "poster-type", format: "poster", fr: "Affiche typographique", en: "Type poster", pages: 1, fields: posterFields, render: poster("type") },
  { id: "poster-promo", format: "poster", fr: "Affiche promotion", en: "Sale poster", pages: 1, fields: promoFields, render: posterPromo },
  { id: "menu-classic", format: "menu", fr: "Menu classique", en: "Classic menu", pages: 1, fields: menuFields, render: menu("classic") },
  { id: "menu-photo", format: "menu", fr: "Menu avec photo", en: "Photo menu", pages: 1, fields: menuFields, render: menu("photo") },
  { id: "menu-board", format: "menu", fr: "Menu du jour et formule", en: "Daily menu with set price", pages: 1, fields: menuFields, render: menu("board") },
  { id: "lh-classic", format: "letterhead", fr: "En-tête classique", en: "Classic letterhead", pages: 1, fields: letterheadFields, render: letterhead("classic") },
  { id: "lh-band", format: "letterhead", fr: "En-tête à bandeau", en: "Banded letterhead", pages: 1, fields: letterheadFields, render: letterhead("band") },
  { id: "lh-centered", format: "letterhead", fr: "En-tête centré", en: "Centred letterhead", pages: 1, fields: letterheadFields, render: letterhead("centered") },
  { id: "diploma-classic", format: "diploma", fr: "Diplôme classique", en: "Classic diploma", pages: 1, fields: diplomaFields, render: diploma("classic") },
  { id: "diploma-modern", format: "diploma", fr: "Certificat moderne", en: "Modern certificate", pages: 1, fields: diplomaFields, render: diploma("modern") },
  { id: "diploma-attestation", format: "diploma", fr: "Attestation de formation", en: "Training certificate", pages: 1, fields: diplomaFields.map((x) => x.key === "kind" ? { ...x, value: "Attestation" } : x.key === "title" ? { ...x, value: "Attestation de formation" } : x.key === "intro" ? { ...x, value: "Nous attestons que" } : x), render: diploma("attestation") },
  { id: "border-double", format: "border", fr: "Bordure double", en: "Double border", pages: 1, fields: borderFields, render: border("double") },
  { id: "border-kente", format: "border", fr: "Bordure tissée", en: "Woven border", pages: 1, fields: borderFields, render: border("kente") },
  { id: "border-corners", format: "border", fr: "Bordure à coins", en: "Corner border", pages: 1, fields: borderFields, render: border("corners") },
  { id: "other-notice", format: "other", fr: "Note d'information", en: "Notice", pages: 1, fields: noticeFields, render: notice },
  { id: "other-vouchers", format: "other", fr: "Bons cadeaux (3 par page)", en: "Gift vouchers (3 per page)", pages: 1, fields: voucherFields, render: vouchers },
  { id: "other-programme", format: "other", fr: "Programme d'événement", en: "Event programme", pages: 1, fields: programmeFields, render: programme },
];

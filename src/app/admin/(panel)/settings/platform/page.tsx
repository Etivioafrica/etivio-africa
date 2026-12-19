import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { requireAdmin } from "@/lib/admin";
import { savePlatformSettings } from "../actions";

export const metadata = { title: "Platform settings" };

const SOCIALS = [
  { key: "social_x", label: "X (Twitter)", placeholder: "x.com/etivio" },
  { key: "social_instagram", label: "Instagram", placeholder: "instagram.com/etivio" },
  { key: "social_linkedin", label: "LinkedIn", placeholder: "linkedin.com/company/etivio" },
  { key: "social_youtube", label: "YouTube", placeholder: "youtube.com/@etivio" },
  { key: "social_tiktok", label: "TikTok", placeholder: "tiktok.com/@etivio" },
] as const;

export default async function PlatformSettings() {
  const { admin, db } = await requireAdmin("settings");
  const { data: s } = await db.from("platform_settings").select("*").single();

  if (!admin.isSuper)
    return (
      <section className="et-card">
        <div className="et-card-head">
          <h2>Platform</h2>
        </div>
        <dl className="et-kv et-card-pad">
          <dt>Commission, Etivio sales</dt>
          <dd>{Number(s?.commission_percent ?? 50)}%</dd>
          <dt>Commission, author link sales</dt>
          <dd>{Number(s?.author_link_commission_percent ?? 20)}%</dd>
          <dt>Commission, books</dt>
          <dd>{Number(s?.book_commission_percent ?? 20)}%</dd>
          <dt>Commission, book author link sales</dt>
          <dd>{Number(s?.book_link_commission_percent ?? 10)}%</dd>
          <dt>Support email</dt>
          <dd>{s?.support_email || "Not set"}</dd>
          <dt>WhatsApp</dt>
          <dd>{s?.support_whatsapp || "Not set"}</dd>
        </dl>
      </section>
    );

  return (
    <ActionForm action={savePlatformSettings} toast className="et-page">
      <section className="et-card">
        <div className="et-card-head">
          <h2>Money</h2>
        </div>
        <div className="et-card-pad et-form">
          <div className="et-form-grid">
            <div className="et-field">
              <label htmlFor="commission_percent">Commission on Etivio sales (%)</label>
              <input id="commission_percent" name="commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={Number(s?.commission_percent ?? 50)} />
              <small>Etivio&apos;s share when the buyer found the course on Etivio. The rest goes to the author.</small>
            </div>
            <div className="et-field">
              <label htmlFor="author_link_commission_percent">Commission on author link sales (%)</label>
              <input id="author_link_commission_percent" name="author_link_commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={Number(s?.author_link_commission_percent ?? 20)} />
              <small>Etivio&apos;s share when the buyer came through the author&apos;s own share link (within 30 days).</small>
            </div>
            <div className="et-field">
              <label htmlFor="book_commission_percent">Commission on book sales (%)</label>
              <input id="book_commission_percent" name="book_commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={Number(s?.book_commission_percent ?? 20)} />
              <small>Etivio&apos;s share of a normal bookstore sale. Courses and other products use the rates above.</small>
            </div>
            <div className="et-field">
              <label htmlFor="book_link_commission_percent">Commission on book author link sales (%)</label>
              <input id="book_link_commission_percent" name="book_link_commission_percent" type="number" min={0} max={100} step="0.5" defaultValue={Number(s?.book_link_commission_percent ?? 10)} />
              <small>Etivio&apos;s share of a book sold through the author&apos;s own link.</small>
            </div>
          </div>
          <small className="et-muted">Changes apply to future sales only.</small>
        </div>
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Invite rewards</h2>
          <span className="et-muted" style={{ fontSize: 12.5 }}>
            Wallet credit when an invited friend buys their first course
          </span>
        </div>
        <div className="et-card-pad et-form-grid">
          <div className="et-field">
            <label htmlFor="referral_percent">Inviter gets (%)</label>
            <input id="referral_percent" name="referral_percent" type="number" min={0} max={50} step="0.5" defaultValue={Number(s?.referral_percent ?? 10)} />
            <small>Share of what the friend paid on their first course. 0 turns it off.</small>
          </div>
          <div className="et-field">
            <label htmlFor="referral_friend_percent">Friend gets back (%)</label>
            <input id="referral_friend_percent" name="referral_friend_percent" type="number" min={0} max={50} step="0.5" defaultValue={Number(s?.referral_friend_percent ?? 5)} />
            <small>Cash back to the new member on that same purchase.</small>
          </div>
          <div className="et-field">
            <label htmlFor="referral_cap">Most per reward (₦)</label>
            <input id="referral_cap" name="referral_cap" type="number" min={0} step="100" defaultValue={(s?.referral_cap_minor ?? 500000) / 100} />
            <small>Caps each credit, for the inviter and the friend.</small>
          </div>
          <div className="et-field">
            <label htmlFor="referral_days">Days to buy</label>
            <input id="referral_days" name="referral_days" type="number" min={1} max={365} defaultValue={s?.referral_days ?? 90} />
            <small>How long after signing up the first purchase still counts.</small>
          </div>
          <div className="et-field">
            <label htmlFor="referral_hold_days">Hold before paying (days)</label>
            <input id="referral_hold_days" name="referral_hold_days" type="number" min={0} max={60} defaultValue={s?.referral_hold_days ?? 7} />
            <small>Credit waits this long after the purchase, so a refund can cancel it first.</small>
          </div>
          <div className="et-field">
            <label htmlFor="tutor_referral_percent">Inviting a tutor (%)</label>
            <input id="tutor_referral_percent" name="tutor_referral_percent" type="number" min={0} max={50} step="0.5" defaultValue={Number(s?.tutor_referral_percent ?? 5)} />
            <small>Share of each sale by a tutor someone invited, paid from Etivio&apos;s fee (never more than the fee). 0 turns it off.</small>
          </div>
          <div className="et-field">
            <label htmlFor="tutor_referral_days">Tutor reward window (days)</label>
            <input id="tutor_referral_days" name="tutor_referral_days" type="number" min={1} max={365} defaultValue={s?.tutor_referral_days ?? 90} />
            <small>Counted from the tutor&apos;s first sale.</small>
          </div>
        </div>
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Support contact</h2>
          <span className="et-muted" style={{ fontSize: 12.5 }}>
            Shown to learners who need help
          </span>
        </div>
        <div className="et-card-pad et-form-grid">
          <div className="et-field">
            <label htmlFor="usd_rate_naira">Naira per US dollar</label>
            <input id="usd_rate_naira" name="usd_rate_naira" inputMode="decimal" defaultValue={s?.usd_rate_naira ?? ""} placeholder="e.g. 1500" />
            <small>Used to show dollar prices for the international card option at checkout. Leave empty to turn that option off.</small>
          </div>
          <div className="et-field">
            <label htmlFor="support_email">Support email</label>
            <input id="support_email" name="support_email" type="email" defaultValue={s?.support_email ?? ""} placeholder="support@etivio.co" />
          </div>
          <div className="et-field">
            <label htmlFor="support_whatsapp">WhatsApp number</label>
            <input id="support_whatsapp" name="support_whatsapp" defaultValue={s?.support_whatsapp ?? ""} placeholder="+234 801 234 5678" inputMode="tel" />
            <small>Adds a &quot;Chat on WhatsApp&quot; link to the site footer.</small>
          </div>
        </div>
      </section>

      <section className="et-card">
        <div className="et-card-head">
          <h2>Social links</h2>
          <span className="et-muted" style={{ fontSize: 12.5 }}>
            Shown in the footer of public pages. Leave empty to hide.
          </span>
        </div>
        <div className="et-card-pad et-form-grid">
          {SOCIALS.map((x) => (
            <div key={x.key} className="et-field">
              <label htmlFor={x.key}>{x.label}</label>
              <input id={x.key} name={x.key} defaultValue={s?.[x.key] ?? ""} placeholder={x.placeholder} inputMode="url" />
            </div>
          ))}
        </div>
      </section>

      <div className="et-form-foot">
        <SubmitButton>Save platform settings</SubmitButton>
      </div>
    </ActionForm>
  );
}

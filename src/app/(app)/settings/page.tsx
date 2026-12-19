import { notFound } from "next/navigation";
import { LanguageSetting } from "./LanguageSetting";
import { ActionForm, SubmitButton } from "@/components/dash/ActionForm";
import { AvatarEditor } from "@/components/dash/AvatarEditor";
import { CountedField } from "@/components/dash/CountedField";
import { getCurrentUser } from "@/lib/auth";
import { PROFILE_LIMITS } from "@/lib/profile-limits";
import { getProfileDetails } from "@/lib/data/profile";
import { getCountry } from "@/lib/data/seller-badges";
import { COUNTRIES } from "@/lib/countries";
import { updateProfile } from "./actions";
import { LearningPrefsButton } from "./LearningPrefsButton";
import { SetRow } from "./SetRow";
import { UsernamePicker } from "./UsernamePicker";
import { cookies } from "next/headers";
import { DataSaverToggle } from "@/components/shell/LowData";

export const metadata = { title: "Settings" };

export default async function ProfileSettings() {
  const user = await getCurrentUser();
  const [p, country, jar] = await Promise.all([getProfileDetails(user.id), getCountry(user.id), cookies()]);
  if (!p) notFound();

  return (
    <>
    {/* The id is targeted by the Cancel / Save buttons in the settings banner. */}
    <ActionForm action={updateProfile} id="settings-details" className="et-set-form" toast>
      <SetRow title="Public profile" sub="Your name and headline, shown on your profile and courses.">
        <div className="et-field">
          <label htmlFor="full_name">Full name</label>
          <CountedField id="full_name" name="full_name" defaultValue={user.name} autoComplete="name" max={PROFILE_LIMITS.name} />
        </div>
        <div className="et-field">
          <label htmlFor="headline">Headline</label>
          <CountedField id="headline" name="headline" defaultValue={p.headline ?? ""} placeholder="Product designer learning data analysis" max={PROFILE_LIMITS.headline} />
        </div>
        <div className="et-field">
          <label htmlFor="location">Location</label>
          <CountedField id="location" name="location" defaultValue={p.location ?? ""} placeholder="Lagos, Nigeria" max={PROFILE_LIMITS.location} />
        </div>
        <div className="et-field">
          <label htmlFor="country">Country</label>
          <select id="country" name="country" defaultValue={country}>
            <option value="">Not set</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <small>Buyers can find authors by country on the Tutors page.</small>
        </div>
      </SetRow>

      <SetRow title="Username" sub="Your public profile link. Share it anywhere.">
        <UsernamePicker current={p.username} />
        <label className="et-set-box et-set-box-row" style={{ cursor: "pointer" }}>
          <span>
            <b>Public profile</b>
            <small>Anyone with your link can see your name, bio, links, and completed courses. Never your email.</small>
          </span>
          <input type="checkbox" role="switch" className="et-toggle" name="profile_public" defaultChecked={p.profilePublic} />
        </label>
        <label className="et-set-box et-set-box-row" style={{ cursor: "pointer" }}>
          <span>
            <b>Show what I&apos;m currently learning</b>
            <small>Lists your in-progress courses on your public profile.</small>
          </span>
          <input type="checkbox" role="switch" className="et-toggle" name="show_current_learning" defaultChecked={p.showCurrentLearning} />
        </label>
      </SetRow>

      <SetRow title="Profile picture" sub="Shown on your profile, in chats, and next to your courses.">
        <AvatarEditor variant="row" url={user.avatarUrl} initial={(user.name || user.email).charAt(0).toUpperCase()} seed={user.name || user.email} />
      </SetRow>

      <SetRow title="About you" sub="What you're learning or teaching. Interests help us suggest courses.">
        <div className="et-field">
          <label htmlFor="bio">Bio</label>
          <CountedField as="textarea" id="bio" name="bio" rows={4} defaultValue={p.bio ?? ""} max={PROFILE_LIMITS.bio} />
        </div>
        <div className="et-field">
          <label htmlFor="interests">Interests</label>
          <CountedField id="interests" name="interests" defaultValue={p.interests.join(", ")} placeholder="Design, Data, Marketing" max={PROFILE_LIMITS.interests} />
          <small>Separate with commas, up to 12.</small>
        </div>
        <div className="et-field">
          <label>Learning goals</label>
          <small>Change your goals, topics, level and how much time you have. We use them for course suggestions and your weekly goal.</small>
          <div>
            <LearningPrefsButton />
          </div>
        </div>
      </SetRow>

      <SetRow title="Links" sub="Where people can find you elsewhere.">
        <div className="et-field">
          <label htmlFor="website_url">Website</label>
          <CountedField id="website_url" name="website_url" defaultValue={p.websiteUrl ?? ""} placeholder="yoursite.com" max={PROFILE_LIMITS.url} />
        </div>
        <div className="et-field">
          <label htmlFor="linkedin_url">LinkedIn</label>
          <CountedField id="linkedin_url" name="linkedin_url" defaultValue={p.linkedinUrl ?? ""} placeholder="linkedin.com/in/you" max={PROFILE_LIMITS.url} />
        </div>
        <div className="et-field">
          <label htmlFor="x_url">X</label>
          <CountedField id="x_url" name="x_url" defaultValue={p.xUrl ?? ""} placeholder="x.com/you" max={PROFILE_LIMITS.url} />
        </div>
      </SetRow>

      <div className="et-set-foot">
        <SubmitButton>Save changes</SubmitButton>
      </div>
    </ActionForm>
    <div className="et-set-form">
      <LanguageSetting />
      <SetRow title="Data saver" sub="For slow or costly mobile data. Pictures and videos in Highway and communities load only when you tap them, and animations stop. Saved on this device.">
        <DataSaverToggle on={jar.get("et-lowdata")?.value === "1"} />
      </SetRow>
    </div>
    </>
  );
}

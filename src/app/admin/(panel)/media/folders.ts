// The picture folders shown in Admin > Media. Blog and post pictures can also sit inside text, which isn't checked,
// so only folders whose images are tracked can be deleted from here.
export const MEDIA_FOLDERS = [
  { id: "covers", label: "Covers", deletable: true },
  { id: "banners", label: "Banners", deletable: true },
  { id: "blog", label: "Blog", deletable: false },
  { id: "posts", label: "Highway posts", deletable: false },
] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number]["id"];

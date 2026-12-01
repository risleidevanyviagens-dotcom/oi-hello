export const PROFILE_KEY = "criarte-vendas-v1-profile";
export const emptyProfile = {
  name: "",
  email: "",
  whatsapp: "",
  photo: "",
  business: "",
  logo: "",
  segment: "",
  products: "",
  audience: "",
  instagram: "",
  channels: "",
  city: "",
  state: "",
  tone: "",
  colors: "",
  differences: "",
  preferences: "",
};
export type Profile = typeof emptyProfile;
export function parseProfile(raw: string | null): Profile {
  const result = { ...emptyProfile };
  if (!raw) return result;
  const data = JSON.parse(raw);
  for (const key of Object.keys(result) as (keyof Profile)[])
    if (typeof data?.[key] === "string") result[key] = data[key];
  return result;
}
export function readProfile(storage: Pick<Storage, "getItem">): Profile {
  return parseProfile(storage.getItem(PROFILE_KEY));
}
export function saveProfile(storage: Pick<Storage, "setItem">, profile: Profile) {
  storage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
export function communicationContext(profile: Profile) {
  const {
    business,
    segment,
    products,
    audience,
    instagram,
    channels,
    city,
    state,
    tone,
    colors,
    differences,
    preferences,
  } = profile;
  return {
    business,
    segment,
    products,
    audience,
    instagram,
    channels,
    city,
    state,
    tone,
    colors,
    differences,
    preferences,
  };
}

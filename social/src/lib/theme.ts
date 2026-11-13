import { loadFont as loadLilita } from "@remotion/google-fonts/LilitaOne";
import { loadFont as loadCaveat } from "@remotion/google-fonts/Caveat";
import { loadFont as loadFigtree } from "@remotion/google-fonts/Figtree";
import { useVideoConfig } from "remotion";

// Same palette as the landing (landing/DESIGN.md): ink outlines, colour fields.
export const C = {
  ink: "#1B1647",
  cream: "#FFF7E6",
  sun: "#FFCB3D",
  mint: "#74DDB0",
  sky: "#93D5FF",
  bubble: "#FFB5D2",
  lilac: "#CFC6FF",
  flame: "#FF7A59",
  violet: "#5546F5",
  ice: "#E4F5FF",
  iceInk: "#3E9FE0",
  white: "#FFFFFF",
};

const subsets: ("latin" | "latin-ext")[] = ["latin", "latin-ext"];
export const F = {
  poster: loadLilita("normal", { weights: ["400"], subsets }).fontFamily,
  hand: loadCaveat("normal", { weights: ["700"], subsets }).fontFamily,
  body: loadFigtree("normal", { weights: ["600", "800"], subsets }).fontFamily,
};

/** u = 1px at 1080 on the short side, so every size scales with the format. */
export const useLayout = () => {
  const { width, height, fps } = useVideoConfig();
  const vertical = height > width;
  const u = Math.min(width, height) / 1080;
  return { width, height, fps, vertical, u };
};

export const sticker = (u: number, shadow = C.ink, border = 5) => ({
  border: `${border * u}px solid ${C.ink}`,
  boxShadow: `${9 * u}px ${9 * u}px 0 ${shadow}`,
});

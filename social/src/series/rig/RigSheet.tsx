import React from "react";
import { AbsoluteFill } from "remotion";
import { Mivo } from "./Mivo";

// Static pose sheet to check the drawing against the design reference.
export const RigSheet: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#FFF7E6" }}>
    <svg width={1920} height={1080}>
      <Mivo x={260} y={820} scale={1.1} pose={{ showLegs: true, outfit: "jacket", headphones: true, armR: { shoulder: 135, elbow: 25 } }} />
      <Mivo x={740} y={820} scale={1.1} pose={{ showLegs: true, eyes: "closed", mouth: "yawn", mouthOpen: 1, armL: { shoulder: 145, elbow: -25 }, armR: { shoulder: 145, elbow: -25 } }} />
      <Mivo x={1200} y={820} scale={1.1} pose={{ showLegs: true, mouth: "o", brows: 1, look: [6, 0], armR: { shoulder: 60, elbow: 100 } }} />
      <Mivo x={1660} y={820} scale={1.1} pose={{ showLegs: true, outfit: "jacket", headphones: true, eyes: "happy", mouth: "grin", headTilt: -8, armL: { shoulder: 40, elbow: 90 } }} />
    </svg>
  </AbsoluteFill>
);

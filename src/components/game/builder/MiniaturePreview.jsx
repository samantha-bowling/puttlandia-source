import { COLOR, VAR } from "@/design/tokens";
import { SCENE } from "@/lib/province-builder/scene";
import { t } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";

const DEG = Math.PI / 180;

// The province's miniature as the map draws it: the landmark in its pond, the signature pieces round the kerb
// at their bearings (scene.miniature, worked out by src/game/district-preview.js, as for the Atoll).
export default function MiniaturePreview({ scene, lang }) {
  const pond = SCENE.pond;
  const { landmark, layout } = scene;
  return (
    <Panel title={t("builderMiniature", lang)} subtitle={t("builderMiniatureSub", lang)}>
      <svg viewBox="-17 -17 34 34" data-testid="builder-miniature" role="img" aria-label={t("builderMiniature", lang)} className="mx-auto aspect-square w-full max-w-[320px]">
        <circle r="16.5" fill="#B8E29A" />
        <circle r={pond + 0.7} fill="#FF8FB1" />
        <circle r={pond - 0.2} fill={layout.terrain.water} />
        <circle r={Math.min(3, landmark.r)} fill={landmark.colour} style={{ stroke: VAR.ink }} strokeWidth="0.25" />
        <path d="M0 -1.6 L0 -4" style={{ stroke: VAR.ink }} strokeWidth="0.25" strokeLinecap="round" opacity="0.5" />
        {scene.miniature.map((piece, i) => {
          const r = piece.radius || 1;
          const out = pond + 1.1 + r;
          const x = Math.sin(piece.at * DEG) * out;
          const z = -Math.cos(piece.at * DEG) * out;
          if (piece.kind === "building" || piece.kind === "cottage") {
            return <rect key={i} x={x - piece.w / 2} y={z - piece.d / 2} width={piece.w} height={piece.d} rx="0.2" fill={piece.wall} stroke={piece.roof} strokeWidth="0.35" transform={`rotate(${piece.at + 180} ${x} ${z})`} />;
          }
          return <circle key={i} cx={x} cy={z} r={r * 0.8} fill={piece.colour || COLOR.pop} style={{ stroke: VAR.ink }} strokeWidth="0.2" />;
        })}
      </svg>
    </Panel>
  );
}
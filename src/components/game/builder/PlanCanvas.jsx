import { createElement, useMemo, useRef } from "react";
import { planShapes } from "@/lib/province-builder/plan";
import { t } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";

// The plan from above (src/lib/province-builder/plan.js), drawn as SVG. Tap an authored piece to select it,
// drag it to move it; tap open ground to go back to the terrain.
export default function PlanCanvas({ scene, problems, selected, onSelect, onMove, lang }) {
  const svgRef = useRef(null);
  const drag = useRef(null);
  const { viewBox, shapes } = useMemo(() => planShapes(scene, problems, selected), [scene, problems, selected]);

  const toWorld = (event) => {
    const svg = svgRef.current;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const at = point.matrixTransform(svg.getScreenCTM().inverse());
    return { x: at.x, z: at.y };
  };
  const grab = (event, ref) => {
    event.stopPropagation();
    onSelect(ref);
    drag.current = ref;
    svgRef.current.setPointerCapture(event.pointerId);
  };
  const move = (event) => {
    if (!drag.current) return;
    const at = toWorld(event);
    onMove(drag.current, at.x, at.z);
  };
  const drop = () => {
    drag.current = null;
  };

  return (
    <Panel title={t("builderPlan", lang)} subtitle={t("builderPlanSub", lang)}>
      <svg
        ref={svgRef}
        viewBox={viewBox}
        data-testid="builder-plan"
        role="img"
        aria-label={t("builderPlan", lang)}
        className="aspect-square w-full touch-none select-none overflow-hidden rounded-control"
        onPointerDown={() => onSelect(null)}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
      >
        {shapes.map((shape) =>
          createElement(
            shape.type,
            { key: shape.key, ...shape.attrs, onPointerDown: shape.ref ? (event) => grab(event, shape.ref) : undefined, style: shape.ref ? { cursor: "grab" } : { pointerEvents: shape.generated ? "none" : undefined } },
            shape.text
          )
        )}
      </svg>
    </Panel>
  );
}
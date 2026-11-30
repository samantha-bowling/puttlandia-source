import LiveCar from "@/components/game/town/LiveCar";

// The lit turntable a car turns on, and what is said under it.
export default function Turntable({ car, name, line, plate }) {
  return (
    <div className="relative mt-3 flex flex-col items-center">
      <div aria-hidden="true" className="pointer-events-none absolute -top-6 left-1/2 h-[300px] w-[250px] -translate-x-1/2 bg-paper/10 [clip-path:polygon(38%_0,62%_0,100%_100%,0_100%)]" />
      {/* The car stands on the turntable: drawn after it, so it is in front. */}
      <div className="relative flex w-[260px] flex-col items-center pb-1">
        <div aria-hidden="true" className="absolute bottom-0 h-11 w-[260px] rounded-[50%] bg-tint-butter shadow-lip-gold" />
        <LiveCar car={car} width={260} height={150} className="relative" />
      </div>
      {plate}
      <div className="relative mt-3 flex flex-col items-center gap-0.5 px-5 text-center leading-tight">
        <span className="font-display text-title font-bold text-paper">{name}</span>
        <span className="text-note font-extrabold text-ink-soft">{line}</span>
      </div>
    </div>
  );
}

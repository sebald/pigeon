import { Neck } from "./Neck";
import { Title } from "./Title";

export function Empty() {
  return (
    <div className="flex flex-1 flex-col text-center">
      <div className="flex-2" />
      <div className="relative z-10 pb-6">
        <Title>Nobody is waiting</Title>
        <p className="text-muted-foreground">New questions land here.</p>
      </div>
      {/* As large as the room below the text allows. */}
      <div className="pointer-events-none relative flex-3">
        <Neck />
      </div>
    </div>
  );
}

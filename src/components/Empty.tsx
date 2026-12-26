import leaning from "../../brand/leaning.png";
import { Title } from "./Title";

export function Empty() {
  return (
    <div className="flex flex-1 flex-col text-center">
      <div className="flex-2" />
      <div className="relative z-10 pb-6">
        <Title>Nobody is waiting</Title>
        <p className="text-muted-foreground">New questions land here.</p>
      </div>
      {/* As large as the room below the text allows. The 5 rem more are for the way in, it starts higher up. */}
      <div className="pointer-events-none relative flex-3">
        <div className="absolute inset-x-0 -top-20 bottom-0 overflow-hidden">
          <img
            src={leaning}
            alt=""
            className="leans-in absolute bottom-0 left-0 h-[calc((100%-5rem)*1.56)] max-h-[564px] max-w-none -translate-x-1/5 translate-y-[36.5%]"
          />
        </div>
      </div>
    </div>
  );
}

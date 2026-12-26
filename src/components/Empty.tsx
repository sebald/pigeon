import leaning from "../../brand/leaning.png";
import { Question } from "./Question";

export function Empty() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="relative z-10 mb-[176px]">
        <Question>Nobody is waiting</Question>
        <p className="text-muted-foreground">New questions land here.</p>
      </div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img src={leaning} alt="" className="leans-in absolute -bottom-[206px] -left-[90px] w-[450px] max-w-none" />
      </div>
    </div>
  );
}

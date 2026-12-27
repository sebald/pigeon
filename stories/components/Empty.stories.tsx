import preview from "../../.storybook/preview";
import { useState } from "react";
import { Empty } from "../../src/components/Empty";
import { PigeonContext } from "../../src/context";
import { Alone, Do, usePigeon } from "../Playground";

const meta = preview.meta({ title: "The list/Empty inbox", component: Empty });

export const NobodyIsWaiting = meta.story({ name: "Nobody is waiting", render: () => <Alone scene="empty"><div className="flex h-dvh flex-col"><Empty /></div></Alone> });

function PigeonPlay() {
  const { state, ...shared } = usePigeon();
  const [popsUp, setPopsUp] = useState(true);
  const [here, setHere] = useState(true);
  return (
    <div className="relative flex h-dvh flex-col">
      <PigeonContext value={{ ...shared, state: { ...state, settings: { ...state.settings, pigeonPopsUp: popsUp } } }}>{here && <Empty />}</PigeonContext>
      <div className="absolute top-3 right-3 z-20 flex gap-2"><Do onClick={() => { setPopsUp(!popsUp); setHere(true); }}>{popsUp ? "Without motion" : "With motion"}</Do><Do onClick={() => setHere(!here)}>{here ? "Duck" : "Look out"}</Do></div>
    </div>
  );
}
/** It pops up from below, its heavy head swings after it, and ducks when a question comes. */
export const InMotion = meta.story({ name: "In motion", render: () => <Alone scene="empty"><PigeonPlay /></Alone> });

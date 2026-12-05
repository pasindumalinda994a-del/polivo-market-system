import { createContext, useContext } from "react";

export type PartyExtraLayer = "inline" | "suggestion";

type PartyLayerApi = {
  setLayer: (layer: PartyExtraLayer | null) => void;
  registerEscape: (handler: ((layer: PartyExtraLayer) => void) | null) => void;
};

export const PartyLayerContext = createContext<PartyLayerApi>({
  setLayer: () => undefined,
  registerEscape: () => undefined,
});

export function usePartyLayers(): PartyLayerApi {
  return useContext(PartyLayerContext);
}

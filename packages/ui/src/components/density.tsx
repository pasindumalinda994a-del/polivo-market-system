"use client";

import * as React from "react";

export type Density = "default" | "compact";

const DensityContext = React.createContext<Density>("default");

export interface DensityProviderProps {
  value: Density;
  children: React.ReactNode;
}

/**
 * Client controls read the context; tables read the `data-density` ancestor through CSS so they
 * stay hook-free for server rendering. The wrapper uses `display: contents` to stay layout-neutral.
 */
function DensityProvider({ value, children }: DensityProviderProps) {
  return (
    <DensityContext.Provider value={value}>
      <div data-density={value} className="contents">
        {children}
      </div>
    </DensityContext.Provider>
  );
}

function useDensity(): Density {
  return React.useContext(DensityContext);
}

export { DensityProvider, useDensity };

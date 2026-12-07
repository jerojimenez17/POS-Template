"use client";
import React from "react";
interface props {
  text: string;
  handleClick: () => void;
  active: boolean;
}
const FilterSwitch = ({ text, handleClick, active }: props) => {
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 min-w-[44px] items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-blue-300 ${
        active
          ? "border-blue-800 bg-blue-800 text-white dark:border-blue-300 dark:bg-blue-300 dark:text-slate-950"
          : "border-slate-500 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex size-4 items-center justify-center rounded-full border text-[0.65rem] leading-none ${
          active
             ? "border-white/80 text-white dark:border-slate-950 dark:text-slate-950"
            : "border-slate-500 text-transparent dark:border-slate-500"
        }`}
      >
        ✓
      </span>
      {text}
    </button>
  );
};

export default FilterSwitch;

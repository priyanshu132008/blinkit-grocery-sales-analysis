"use client";

import { BarChart3, Boxes, LayoutDashboard, MessageCircleQuestion, Network, Store, X } from "lucide-react";

import { BlinkitLogo } from "./BlinkitLogo";

export type ViewId = "overview" | "products" | "outlets" | "drivers";

const NAV: { id: ViewId; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Overview & Trends", sub: "Objective 1", icon: <LayoutDashboard size={18} /> },
  { id: "products", label: "Products & Categories", sub: "Objectives 1 & 3", icon: <Boxes size={18} /> },
  { id: "outlets", label: "Outlets & Geography", sub: "Objectives 1 & 3", icon: <Store size={18} /> },
  { id: "drivers", label: "Drivers & Data Audit", sub: "Objectives 2 & 3", icon: <Network size={18} /> },
];

export function Sidebar({
  view,
  onSelect,
  onAskAi,
  open,
  onClose,
}: {
  view: ViewId;
  onSelect: (v: ViewId) => void;
  onAskAi: () => void;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={onClose} aria-hidden />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[270px] shrink-0 overflow-y-auto bg-yellow transition-transform lg:sticky lg:top-0 lg:z-10 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand header (old arrangement: icon + title + prepared-by line) */}
        <div className="flex items-start justify-between px-4 py-4">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 size={20} className="shrink-0 text-green" />
              <BlinkitLogo compact />
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-ink/70">BlinkIT Grocery Sales Analytics</p>
            <span className="mt-1 inline-block rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-yellowSoft">
              Prepared by Priyanshu &bull; SapphireIQ
            </span>
          </div>
          <button className="rounded-md p-1 hover:bg-yellowSoft lg:hidden" onClick={onClose} aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <nav className="mt-2 space-y-1 px-2">
          {NAV.map((item) => {
            const active = item.id === view;
            return (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm ${
                  active ? "bg-green text-white" : "text-ink hover:bg-yellowSoft"
                }`}
              >
                {item.icon}
                <span>
                  <span className="block font-medium leading-tight">{item.label}</span>
                  <span className={`block text-[10.5px] ${active ? "text-white/70" : "text-ink/60"}`}>{item.sub}</span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* pb-14 keeps the corner badge clear of the CTA text */}
        <div className="mt-8 px-3 pb-14">
          <button
            onClick={onAskAi}
            className="w-full rounded-xl border border-[#dfb445] bg-white/80 p-3 text-left shadow-sm hover:border-ink"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <MessageCircleQuestion size={16} className="text-green" /> Ask AI Analyst
            </span>
            <span className="mt-1 block text-[11px] text-ink/60">
              Live NVIDIA NIM copilot on your active filtered slice.
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}

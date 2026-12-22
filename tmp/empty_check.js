const EmptyState = ({ icon: Icon, title, description, action }) => /* @__PURE__ */ React.createElement("div", { className: "mx-auto flex max-w-sm flex-col items-center px-4 py-12 text-center" }, Icon ? /* @__PURE__ */ React.createElement("div", { className: "mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100" }, /* @__PURE__ */ React.createElement(Icon, { className: "h-6 w-6 text-slate-400", "aria-hidden": "true" })) : null, /* @__PURE__ */ React.createElement("h2", { className: "text-[15px] font-extrabold tracking-tight text-slate-800" }, title), description ? /* @__PURE__ */ React.createElement("p", { className: "mt-1.5 text-[13px] leading-relaxed text-slate-500" }, description) : null, action ? /* @__PURE__ */ React.createElement("div", { className: "mt-5" }, /* @__PURE__ */ React.createElement(
  "button",
  {
    type: "button",
    onClick: action.onClick,
    className: "inline-flex items-center justify-center rounded-xl border border-brand-700 bg-brand-700 px-5 py-2.5 text-sm font-bold text-white shadow-lift transition hover:bg-brand-800"
  },
  action.label
)) : null);
export default EmptyState;

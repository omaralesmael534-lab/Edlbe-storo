"use client";
import React, { useEffect, useState } from "react";
import { ShieldCheck, BarChart3, Gamepad2, PackageCheck, Cpu, Wallet, KeyRound, MessageSquare } from "lucide-react";

type TabKey = "stats" | "orders" | "games" | "suppliers" | "payments" | "tickets" | "security";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<TabKey>("stats");
  const [stats, setStats] = useState<any>(null);
  const [security, setSecurity] = useState<any>({ email: "", twoFactorEnabled: false });
  const [orders, setOrders] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [payments, setPayments] = useState<any>({ paymentMethods: [], cryptoWallets: [], currencies: [] });
  const [tickets, setTickets] = useState<any[]>([]);
  const [authError, setAuthError] = useState(false);
  const [notice, setNotice] = useState("");

  // Supplier state
  const [supName, setSupName] = useState("MooGold");
  const [supAdapter, setSupAdapter] = useState("MOOGOLD");
  const [supUrl, setSupUrl] = useState("https://moogold.com/wp-json/v1/api");
  const [supKey, setSupKey] = useState("");
  const [supSecret, setSupSecret] = useState("");
  const [supPriority, setSupPriority] = useState(1);
  const [supEnabled, setSupEnabled] = useState(true);

  // Payment & rate edits
  const [pmEdits, setPmEdits] = useState<Record<string, { isEnabled: boolean; account: string; holder: string }>>({});
  const [rateEdits, setRateEdits] = useState<Record<string, string>>({});

  // Package & game edits
  const [expandedGame, setExpandedGame] = useState<string | null>(null);
  const [pkgEdits, setPkgEdits] = useState<Record<string, { price: string; discount: string; sku: string }>>({});
  const [newPkg, setNewPkg] = useState<{ gameId: string; nameAr: string; price: string; sku: string }>({ gameId: "", nameAr: "", price: "", sku: "" });

  // Ticket replies
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Security state
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");

  const loadAll = async () => {
    const res = await fetch("/api/admin/stats");
    if (res.status === 401 || res.status === 403) return setAuthError(true);
    const s = await res.json();
    setStats(s.stats);
    if (s.security) setSecurity(s.security);

    const [o, g, sup, pay, tix] = await Promise.all([
      fetch("/api/admin/orders").then((r) => r.json()),
      fetch("/api/admin/games").then((r) => r.json()),
      fetch("/api/admin/suppliers").then((r) => r.json()),
      fetch("/api/admin/payments").then((r) => r.json()),
      fetch("/api/tickets").then((r) => r.json()),
    ]);
    setOrders(o.orders || []);
    setGames(g.games || []);
    setSuppliers(sup.suppliers || []);
    setPayments(pay || { paymentMethods: [], cryptoWallets: [], currencies: [] });
    setTickets(tix.tickets || []);

    const pmMap: Record<string, { isEnabled: boolean; account: string; holder: string }> = {};
    for (const pm of pay?.paymentMethods || []) {
      const d = (pm.accountDetails || {}) as Record<string, any>;
      pmMap[pm.code] = {
        isEnabled: Boolean(pm.isEnabled),
        account: String(d.account || d.number || d.wallet || ""),
        holder: String(d.holder || d.name || d.note || ""),
      };
    }
    setPmEdits(pmMap);

    const rMap: Record<string, string> = {};
    for (const c of pay?.currencies || []) rMap[c.code] = String(c.rateToUsd ?? "");
    setRateEdits(rMap);

    const pkMap: Record<string, { price: string; discount: string; sku: string }> = {};
    for (const game of g.games || []) {
      for (const p of game.packages || []) {
        pkMap[p.id] = {
          price: String(p.basePriceUsd ?? ""),
          discount: String(p.discountPct ?? "0"),
          sku: String(p.supplierProductId ?? ""),
        };
      }
    }
    setPkgEdits(pkMap);
  };

  useEffect(() => { loadAll(); }, []);

  const postJson = async (url: string, body: any, method = "POST") => {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: await res.json() };
  };

  const handleOrderAction = async (action: string, payload: Record<string, string>) => {
    const { ok, data } = await postJson("/api/admin/orders", { action, ...payload });
    setNotice(ok ? "تم تنفيذ الإجراء على الطلب بنجاح" : data.error || "تعذر تنفيذ الإجراء");
    loadAll();
  };

  const handleToggleGame = async (gameId: string, isActive: boolean) => {
    await postJson("/api/admin/games", { action: "TOGGLE_GAME", gameId, isActive }, "PATCH");
    setNotice("تم تحديث حالة اللعبة");
    loadAll();
  };

  const handleSavePackage = async (packageId: string) => {
    const e = pkgEdits[packageId];
    if (!e) return;
    const { ok, data } = await postJson("/api/admin/games", {
      action: "UPDATE_PACKAGE",
      packageId,
      baseCostUsd: Number(e.price),
      discountPct: Number(e.discount || 0),
      supplierProductId: e.sku,
    }, "PATCH");
    setNotice(ok ? "تم تحديث الباقة" : data.error || "فشل التحديث");
    loadAll();
  };

  const handleCreatePackage = async (gameId: string) => {
    if (!newPkg.nameAr || !newPkg.price) return;
    const { ok, data } = await postJson("/api/admin/games", {
      action: "CREATE_PACKAGE",
      gameId,
      nameAr: newPkg.nameAr,
      baseCostUsd: Number(newPkg.price),
      supplierProductId: newPkg.sku || undefined,
    }, "PATCH");
    if (ok) {
      setNotice("تمت إضافة الباقة بنجاح");
      setNewPkg({ gameId: "", nameAr: "", price: "", sku: "" });
      loadAll();
    } else setNotice(data.error || "فشل إضافة الباقة");
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ok, data } = await postJson("/api/admin/suppliers", {
      name: supName, adapterType: supAdapter, baseUrl: supUrl,
      apiKey: supKey || undefined, apiSecret: supSecret || undefined,
      priority: Number(supPriority) || 1, isEnabled: supEnabled,
    });
    setNotice(ok ? `تم حفظ المورد ${data.name}` : data.error || "فشل الحفظ");
    setSupKey(""); setSupSecret(""); loadAll();
  };

  const handleCheckSupplier = async (supplierId: string) => {
    setNotice("جاري فحص الاتصال...");
    const { data } = await postJson("/api/admin/suppliers", { supplierId }, "PATCH");
    setNotice(data.ok ? `الاتصال ناجح — الرصيد: ${data.balance ?? "متاح"} ${data.currency ?? ""}` : `تعذر الاتصال: ${data.error || "تحقق من المفاتيح"}`);
    loadAll();
  };

  const handleSavePaymentMethod = async (code: string) => {
    const edit = pmEdits[code];
    if (!edit) return;
    const { ok } = await postJson("/api/admin/payments", { type: "PAYMENT_METHOD", code, isEnabled: edit.isEnabled, accountDetails: { account: edit.account, holder: edit.holder } });
    setNotice(ok ? `تم تحديث ${code}` : "فشل التحديث");
    loadAll();
  };

  const handleSaveCurrencyRate = async (code: string) => {
    const rateToUsd = Number(rateEdits[code]);
    if (!rateToUsd || rateToUsd <= 0) return;
    const { ok } = await postJson("/api/admin/payments", { type: "CURRENCY_RATE", code, rateToUsd });
    setNotice(ok ? `تم تحديث سعر ${code}` : "فشل التحديث");
    loadAll();
  };

  const handleReplyTicket = async (ticketId: string, status?: string) => {
    const reply = ticketReplies[ticketId] || "";
    const { ok } = await postJson("/api/tickets", { ticketId, reply, status }, "PATCH");
    if (ok) {
      setNotice("تم تحديث التذكرة");
      setTicketReplies({ ...ticketReplies, [ticketId]: "" });
      loadAll();
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) return setNotice("كلمتا المرور غير متطابقتين");
    const { ok, data } = await postJson("/api/admin/stats", { action: "CHANGE_PASSWORD", currentPassword: curPass, newPassword: newPass });
    setNotice(ok ? "تم تغيير كلمة المرور بنجاح" : data.error || "فشل التغيير");
    if (ok) { setCurPass(""); setNewPass(""); setConfirmPass(""); }
  };

  const handleInit2FA = async () => {
    const { ok, data } = await postJson("/api/admin/stats", { action: "INIT_2FA" });
    if (ok) setTotpSetup({ secret: data.secret, qrDataUrl: data.qrDataUrl });
  };

  const handleEnable2FA = async () => {
    const { ok, data } = await postJson("/api/admin/stats", { action: "ENABLE_2FA", totpCode });
    if (ok) { setNotice("تم تفعيل 2FA بنجاح"); setTotpSetup(null); setTotpCode(""); loadAll(); }
    else setNotice(data.error || "رمز غير صحيح");
  };

  if (authError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <ShieldCheck className="h-12 w-12 text-amber-400 mx-auto" />
        <h1 className="text-2xl font-black text-white">لوحة تحكم الإدارة — تسجيل الدخول مطلوب</h1>
        <p className="text-sm text-slate-400">سجّل الدخول أولاً من الصفحة الرئيسية بحساب الإدارة (admin@edlbe-store.com) ثم حدّث الصفحة.</p>
      </div>
    );
  }

  const tabs = [
    { k: "stats", label: "الإحصائيات", icon: BarChart3 },
    { k: "orders", label: "الطلبات", icon: PackageCheck },
    { k: "games", label: "الألعاب والباقات", icon: Gamepad2 },
    { k: "suppliers", label: "الموردون", icon: Cpu },
    { k: "payments", label: "المدفوعات", icon: Wallet },
    { k: "tickets", label: `التذاكر (${tickets.filter((t) => t.status === "OPEN").length})`, icon: MessageSquare },
    { k: "security", label: "الأمان", icon: KeyRound },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-black text-white">لوحة تحكم edlbe-store</h1>
        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.k} onClick={() => setTab(item.k as TabKey)} className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${tab === item.k ? "bg-blue-600 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>
                <Icon className="h-3.5 w-3.5" />{item.label}
              </button>
            );
          })}
        </div>
      </div>
      {notice && <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-xs font-bold text-sky-300">{notice}</div>}

      {tab === "stats" && stats && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="luxury-glass rounded-2xl p-5"><p className="text-xs text-slate-400">إجمالي المبيعات</p><p className="text-2xl font-black text-sky-400 mt-1">${stats.totalSalesUsd}</p></div>
            <div className="luxury-glass rounded-2xl p-5"><p className="text-xs text-slate-400">صافي الأرباح التقديري</p><p className="text-2xl font-black text-emerald-400 mt-1">${stats.estimatedNetProfitUsd}</p></div>
            <div className="luxury-glass rounded-2xl p-5"><p className="text-xs text-slate-400">الطلبات المكتملة</p><p className="text-2xl font-black text-white mt-1">{stats.completedOrders} / {stats.totalOrders}</p></div>
            <div className="luxury-glass rounded-2xl p-5"><p className="text-xs text-slate-400">العملاء</p><p className="text-2xl font-black text-amber-400 mt-1">{stats.totalCustomers}</p></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="luxury-glass rounded-2xl p-4"><p className="text-xs text-slate-400">تقرير اليوم (24 ساعة)</p><p className="text-lg font-black text-white mt-1">${stats.dailySalesUsd ?? 0} <span className="text-xs text-sky-400">({stats.dailyOrders ?? 0} طلب)</span></p></div>
            <div className="luxury-glass rounded-2xl p-4"><p className="text-xs text-slate-400">تقرير الأسبوع (7 أيام)</p><p className="text-lg font-black text-white mt-1">${stats.weeklySalesUsd ?? 0} <span className="text-xs text-sky-400">({stats.weeklyOrders ?? 0} طلب)</span></p></div>
            <div className="luxury-glass rounded-2xl p-4"><p className="text-xs text-slate-400">تقرير الشهر (30 يوماً)</p><p className="text-lg font-black text-white mt-1">${stats.monthlySalesUsd ?? 0} <span className="text-xs text-sky-400">({stats.monthlyOrders ?? 0} طلب)</span></p></div>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="luxury-glass rounded-2xl p-5 overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="border-b border-white/10 text-slate-400">
              <tr><th className="py-2 px-3">الطلب</th><th className="py-2 px-3">اللعبة ومعرّف اللاعب</th><th className="py-2 px-3">الدفع والإيصال</th><th className="py-2 px-3">الشحن</th><th className="py-2 px-3">المبلغ</th><th className="py-2 px-3">إجراء</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 px-3 font-mono text-white">{o.orderNumber}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white">{o.game?.nameEn} — {o.package?.nameEn}</div>
                    <div className="text-sky-300 font-mono">ID: {o.playerId || "-"} {o.server?.nameEn ? `(${o.server.nameEn})` : ""}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div>{o.paymentMethod} ({o.paymentStatus})</div>
                    {o.manualProof?.referenceNo && <div className="text-amber-300 font-mono">Ref: {o.manualProof.referenceNo} ({o.manualProof.senderAccount})</div>}
                  </td>
                  <td className="py-2.5 px-3">{o.fulfillmentStatus}</td>
                  <td className="py-2.5 px-3 font-bold text-amber-400">${Number(o.totalUsd).toFixed(2)}</td>
                  <td className="py-2.5 px-3 flex flex-wrap gap-1.5">
                    {o.manualProof?.status === "PENDING" && (
                      <>
                        <button onClick={() => handleOrderAction("APPROVE_PROOF", { proofId: o.manualProof.id })} className="rounded bg-emerald-500 px-2.5 py-1 font-bold text-black">اعتماد</button>
                        <button onClick={() => handleOrderAction("REJECT_PROOF", { proofId: o.manualProof.id, note: "إيصال غير مطابق" })} className="rounded bg-rose-500 px-2.5 py-1 font-bold text-white">رفض</button>
                      </>
                    )}
                    {o.fulfillmentStatus === "MANUAL_REVIEW" && <button onClick={() => handleOrderAction("RETRY_FULFILLMENT", { orderId: o.id })} className="rounded bg-sky-500 px-2.5 py-1 font-bold text-black">إعادة الشحن</button>}
                    {o.fulfillmentStatus !== "COMPLETED" && <button onClick={() => handleOrderAction("COMPLETE_MANUAL", { orderId: o.id })} className="rounded bg-blue-600 px-2.5 py-1 font-bold text-white">إتمام يدوي</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "games" && (
        <div className="space-y-4">
          {games.map((g) => (
            <div key={g.id} className="luxury-glass rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={g.imageUrl} alt={g.nameEn} className="h-12 w-12 rounded-lg object-cover" />
                  <div>
                    <p className="font-bold text-white">{g.nameAr} ({g.nameEn})</p>
                    <p className="text-xs text-slate-400">{g.servers?.length || 0} سيرفر • {g.packages?.length || 0} باقة</p>
                  </div>
                </div>
                <div className="flex gap-2 text-xs">
                  <button onClick={() => handleToggleGame(g.id, !g.isActive)} className={`rounded-lg px-3 py-1.5 font-bold ${g.isActive ? "bg-emerald-500 text-black" : "bg-slate-600 text-white"}`}>{g.isActive ? "مفعّلة" : "معطّلة"}</button>
                  <button onClick={() => setExpandedGame(expandedGame === g.id ? null : g.id)} className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white">{expandedGame === g.id ? "إخفاء الباقات" : "تعديل الباقات"}</button>
                </div>
              </div>
              {expandedGame === g.id && (
                <div className="space-y-2 border-t border-white/10 pt-3 text-xs">
                  {g.packages?.map((p: any) => {
                    const ed = pkgEdits[p.id] || { price: String(p.baseCostUsd), discount: String(p.discountPct || 0), sku: String(p.supplierMaps?.[0]?.supplierProductCode || "") };
                    return (
                      <div key={p.id} className="grid gap-2 sm:grid-cols-5 items-center rounded-xl bg-black/30 p-2.5">
                        <span className="font-bold text-white">{p.nameAr}</span>
                        <input value={ed.price} onChange={(e) => setPkgEdits({ ...pkgEdits, [p.id]: { ...ed, price: e.target.value } })} placeholder="السعر $" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                        <input value={ed.discount} onChange={(e) => setPkgEdits({ ...pkgEdits, [p.id]: { ...ed, discount: e.target.value } })} placeholder="خصم %" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                        <input value={ed.sku} onChange={(e) => setPkgEdits({ ...pkgEdits, [p.id]: { ...ed, sku: e.target.value } })} placeholder="MooGold ID" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                        <button onClick={() => handleSavePackage(p.id)} className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-black">حفظ</button>
                      </div>
                    );
                  })}
                  <div className="grid gap-2 sm:grid-cols-4 items-center rounded-xl border border-dashed border-white/20 p-2.5">
                    <input value={newPkg.gameId === g.id ? newPkg.nameAr : ""} onChange={(e) => setNewPkg({ ...newPkg, gameId: g.id, nameAr: e.target.value })} placeholder="اسم باقة جديدة" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                    <input value={newPkg.gameId === g.id ? newPkg.price : ""} onChange={(e) => setNewPkg({ ...newPkg, gameId: g.id, price: e.target.value })} placeholder="السعر $" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                    <input value={newPkg.gameId === g.id ? newPkg.sku : ""} onChange={(e) => setNewPkg({ ...newPkg, gameId: g.id, sku: e.target.value })} placeholder="MooGold ID (اختياري)" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                    <button onClick={() => handleCreatePackage(g.id)} className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-black">+ إضافة باقة</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "suppliers" && (
        <div className="space-y-6">
          <form onSubmit={handleSaveSupplier} className="luxury-glass rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-white">إضافة / تحديث مزود الشحن (MooGold)</h2>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <input value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="اسم المزود" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" required />
              <select value={supAdapter} onChange={(e) => setSupAdapter(e.target.value)} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"><option value="MOOGOLD">MOOGOLD</option><option value="GENERIC_REST">GENERIC_REST</option></select>
              <input value={supUrl} onChange={(e) => setSupUrl(e.target.value)} placeholder="Base URL" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white sm:col-span-2" required />
              <input value={supKey} onChange={(e) => setSupKey(e.target.value)} placeholder="Partner ID / API Key" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
              <input type="password" value={supSecret} onChange={(e) => setSupSecret(e.target.value)} placeholder="Secret Key" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
              <input type="number" value={supPriority} onChange={(e) => setSupPriority(Number(e.target.value))} placeholder="الأولوية" className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
              <label className="flex items-center gap-2 text-slate-300 px-2"><input type="checkbox" checked={supEnabled} onChange={(e) => setSupEnabled(e.target.checked)} />تفعيل المزود</label>
            </div>
            <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white">حفظ بيانات المزود</button>
          </form>
          <div className="luxury-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-white">الموردون ({suppliers.length})</h2>
            {suppliers.map((s) => (
              <div key={s.id} className="rounded-xl border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div><span className="font-bold text-white">{s.name} ({s.adapterType})</span><span className="block text-sky-400">Priority: {s.priority} • {s.isEnabled ? "مفعّل" : "معطّل"}</span></div>
                {s.adapterType === "MOOGOLD" && <button onClick={() => handleCheckSupplier(s.id)} className="rounded-lg bg-sky-500 px-3 py-1.5 font-bold text-black">فحص الرصيد</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "payments" && (
        <div className="space-y-6">
          <div className="luxury-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-white">محافظ الكريبتو</h2>
            {payments.cryptoWallets?.map((w: any) => (
              <div key={w.id} className="rounded-xl border border-white/10 bg-black/40 p-3 flex flex-wrap justify-between text-xs"><span className="font-bold text-sky-400">{w.currency} ({w.network})</span><span className="font-mono text-white break-all">{w.address}</span></div>
            ))}
          </div>
          <div className="luxury-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-white">وسائل الدفع وأرقام الاستلام</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {payments.paymentMethods?.map((pm: any) => {
                const edit = pmEdits[pm.code] || { isEnabled: pm.isEnabled, account: "", holder: "" };
                return (
                  <div key={pm.code} className="rounded-xl border border-white/10 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between"><span className="font-bold text-white">{pm.nameAr}</span><label className="flex items-center gap-1.5 text-slate-300"><input type="checkbox" checked={edit.isEnabled} onChange={(e) => setPmEdits({ ...pmEdits, [pm.code]: { ...edit, isEnabled: e.target.checked } })} />مفعّل</label></div>
                    <input value={edit.account} onChange={(e) => setPmEdits({ ...pmEdits, [pm.code]: { ...edit, account: e.target.value } })} placeholder="رقم الحساب / الهاتف" className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-white" />
                    <input value={edit.holder} onChange={(e) => setPmEdits({ ...pmEdits, [pm.code]: { ...edit, holder: e.target.value } })} placeholder="اسم المستلم أو ملاحظة" className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-white" />
                    <button onClick={() => handleSavePaymentMethod(pm.code)} className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-black">حفظ</button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="luxury-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-white">أسعار الصرف مقابل USD</h2>
            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              {payments.currencies?.map((c: any) => (
                <div key={c.code} className="rounded-xl border border-white/10 p-3 flex items-center gap-2">
                  <span className="font-bold text-white w-14">{c.code}</span>
                  <input value={rateEdits[c.code] ?? ""} onChange={(e) => setRateEdits({ ...rateEdits, [c.code]: e.target.value })} className="w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-white" />
                  <button onClick={() => handleSaveCurrencyRate(c.code)} className="rounded-lg bg-amber-400 px-2.5 py-1 font-bold text-black">حفظ</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "tickets" && (
        <div className="space-y-4">
          {tickets.length === 0 && <div className="luxury-glass rounded-2xl p-6 text-xs text-slate-400">لا توجد تذاكر دعم حالياً.</div>}
          {tickets.map((t) => (
            <div key={t.id} className="luxury-glass rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <div><span className="font-bold text-white text-sm">{t.subject}</span><span className="block text-slate-400">{t.email} {t.orderNo ? `• طلب: ${t.orderNo}` : ""}</span></div>
                <span className="rounded-lg bg-white/10 px-2.5 py-1 font-bold text-sky-400">{t.status}</span>
              </div>
              <div className="space-y-1.5">
                {t.messages?.map((m: any) => (
                  <div key={m.id} className="rounded-xl bg-black/30 p-2.5"><span className="font-bold text-amber-400">{m.senderRole}: </span><span className="text-slate-200">{m.body}</span></div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input value={ticketReplies[t.id] ?? ""} onChange={(e) => setTicketReplies({ ...ticketReplies, [t.id]: e.target.value })} placeholder="اكتب ردك للعميل..." className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
                <button onClick={() => handleReplyTicket(t.id, "IN_PROGRESS")} className="rounded-xl bg-blue-600 px-3 py-2 font-bold text-white">إرسال الرد</button>
                <button onClick={() => handleReplyTicket(t.id, "RESOLVED")} className="rounded-xl bg-emerald-500 px-3 py-2 font-bold text-black">تم الحل</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "security" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={handleChangePassword} className="luxury-glass rounded-2xl p-5 space-y-3 text-xs">
            <h2 className="font-bold text-white text-sm">تغيير كلمة مرور المدير</h2>
            <input type="password" value={curPass} onChange={(e) => setCurPass(e.target.value)} placeholder="كلمة المرور الحالية" className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" required />
            <input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="كلمة المرور الجديدة" className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" required />
            <input type="password" value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)} placeholder="تأكيد كلمة المرور" className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" required />
            <button type="submit" className="rounded-xl bg-blue-600 px-4 py-2 font-bold text-white">تحديث كلمة المرور</button>
          </form>
          <div className="luxury-glass rounded-2xl p-5 space-y-3 text-xs">
            <h2 className="font-bold text-white text-sm">المصادقة الثنائية (2FA)</h2>
            <p className="text-slate-300">الحالة: <span className={security.twoFactorEnabled ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>{security.twoFactorEnabled ? "مفعّلة" : "غير مفعّلة"}</span></p>
            {!security.twoFactorEnabled && !totpSetup && <button onClick={handleInit2FA} className="rounded-xl bg-sky-500 px-4 py-2 font-bold text-black">إعداد 2FA</button>}
            {totpSetup && (
              <div className="space-y-3">
                <img src={totpSetup.qrDataUrl} alt="2FA QR" className="h-36 w-36 rounded-lg bg-white p-1" />
                <p className="font-mono text-slate-300 break-all">المفتاح: {totpSetup.secret}</p>
                <div className="flex gap-2">
                  <input value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="رمز 6 أرقام" className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" />
                  <button onClick={handleEnable2FA} className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-black">تفعيل</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

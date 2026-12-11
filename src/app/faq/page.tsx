export default function FaqPage() {
  const faqs = [
    { q: "كم يستغرق تنفيذ شحن الألعاب؟", a: "يتم الشحن تلقائياً خلال 30 إلى 120 ثانية بعد تأكيد الدفع." },
    { q: "ما هي وسائل الدفع المتاحة في سوريا؟", a: "ندعم شام كاش، سيريتل كاش، MTN كاش (عند التفعيل)، والتحويل المصرفي عبر رفع إثبات التحويل." },
    { q: "كيف يتم الدفع عبر USDT و USDC؟", a: "ينشئ النظام طلب دفع فريد ويعرض عنوان المحفظة ورمز QR، ويتم التحقق على البلوكشين تلقائياً دون الحاجة لصور." },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-black text-white">الأسئلة الشائعة</h1>
      <div className="space-y-4">
        {faqs.map((f, i) => (
          <div key={i} className="luxury-glass rounded-2xl p-5 space-y-2">
            <h2 className="font-bold text-sky-400">{f.q}</h2>
            <p className="text-sm text-slate-300">{f.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

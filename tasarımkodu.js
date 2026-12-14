const oyuncular = [
  { id: "uveys", ad: "Üveys", elo: 1295, agresiflik: 1.32, dusunerekOyun: 0.85 },
  { id: "enes", ad: "Enes", elo: 1355, agresiflik: 1.30, dusunerekOyun: 0.90 },
  { id: "efe", ad: "Efe", elo: 1340, agresiflik: 1.28, dusunerekOyun: 0.90 },
  { id: "omer", ad: "Ömer", elo: 1375, agresiflik: 1.00, dusunerekOyun: 1.35 },
  { id: "kaan", ad: "Kaan", elo: 1235, agresiflik: 0.88, dusunerekOyun: 1.32 },
  { id: "ahmet", ad: "Ahmet", elo: 1260, agresiflik: 0.74, dusunerekOyun: 1.10 },
  { id: "ismail", ad: "İsmail", elo: 1310, agresiflik: 0.76, dusunerekOyun: 1.12 }
];

const KASA_MARJI = 0.76;
const DEPO_ANAHTARI = "chessbet_durum_v1";

let sanalBakiye = 1000.0;
let oynananKuponlar = [];
let aktifMac = null;
let kupon = [];
let seciliOyuncuFiltresi = "hepsi";
let macSonuclari = {};
let aktifSekme = "bulten";

const bakiyeText = document.getElementById("bakiyeText");
const macListesi = document.getElementById("macListesi");
const seciliMacBaslik = document.getElementById("seciliMacBaslik");
const oyuncuAnalizAlani = document.getElementById("oyuncuAnalizAlani");
const marketAlani = document.getElementById("marketAlani");
const kuponListesi = document.getElementById("kuponListesi");
const kuponSayi = document.getElementById("kuponSayi");
const toplamOranEl = document.getElementById("toplamOran");
const tutarInput = document.getElementById("tutarInput");
const olasiKazancEl = document.getElementById("olasiKazanc");
const gecmisKuponlarEl = document.getElementById("gecmisKuponlar");
const oyuncuFiltreEl = document.getElementById("oyuncuFiltre");
const kuponTemizleBtn = document.getElementById("kuponTemizleBtn");
const sonucMacSeciciEl = document.getElementById("sonucMacSecici");
const sonucFormAlanlariEl = document.getElementById("sonucFormAlanlari");
const sonucuKaydetVeKontrolEtBtn = document.getElementById("sonucuKaydetVeKontrolEtBtn");
const kontrolKuponDurumlariEl = document.getElementById("kontrolKuponDurumlari");
const sekmeBultenBtn = document.getElementById("sekmeBultenBtn");
const sekmeKontrolBtn = document.getElementById("sekmeKontrolBtn");
const bulteneDonBtn = document.getElementById("bulteneDonBtn");
const bultenGorunumuEl = document.getElementById("bultenGorunumu");
const kontrolGorunumuEl = document.getElementById("kontrolGorunumu");

function sekmeDegistir(hedefSekme) {
  aktifSekme = hedefSekme === "kontrol" ? "kontrol" : "bulten";

  if (bultenGorunumuEl) {
    bultenGorunumuEl.classList.toggle("aktif", aktifSekme === "bulten");
  }
  if (kontrolGorunumuEl) {
    kontrolGorunumuEl.classList.toggle("aktif", aktifSekme === "kontrol");
  }
  if (sekmeBultenBtn) {
    sekmeBultenBtn.classList.toggle("aktif", aktifSekme === "bulten");
  }
  if (sekmeKontrolBtn) {
    sekmeKontrolBtn.classList.toggle("aktif", aktifSekme === "kontrol");
  }

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (aktifSekme === "kontrol") {
    sonucFormunuDoldur();
    kontrolSayfasiDurumunuCiz();
  } else {
    fiksturuOlustur();
    kuponuGuncelle();
    gecmisKuponlariCiz();
  }
}

if (sekmeBultenBtn) {
  sekmeBultenBtn.addEventListener("click", function () {
    sekmeDegistir("bulten");
  });
}

if (sekmeKontrolBtn) {
  sekmeKontrolBtn.addEventListener("click", function () {
    sekmeDegistir("kontrol");
  });
}

if (bulteneDonBtn) {
  bulteneDonBtn.addEventListener("click", function () {
    sekmeDegistir("bulten");
  });
}

function durumKaydet() {
  try {
    const paket = {
      sanalBakiye: Number.isFinite(sanalBakiye) ? sanalBakiye : 1000,
      oynananKuponlar: Array.isArray(oynananKuponlar) ? oynananKuponlar : [],
      kupon: Array.isArray(kupon) ? kupon : [],
      macSonuclari: macSonuclari && typeof macSonuclari === "object" ? macSonuclari : {}
    };
    localStorage.setItem(DEPO_ANAHTARI, JSON.stringify(paket));
  } catch (e) {
    // Depolama erişilemezse sessizce devam et
  }
}

function durumYukle() {
  try {
    const ham = localStorage.getItem(DEPO_ANAHTARI);
    if (!ham) return;
    const veri = JSON.parse(ham);
    if (typeof veri.sanalBakiye === "number" && Number.isFinite(veri.sanalBakiye)) {
      sanalBakiye = Number(veri.sanalBakiye.toFixed(2));
    }
    if (Array.isArray(veri.oynananKuponlar)) {
      oynananKuponlar = veri.oynananKuponlar;
    }
    if (Array.isArray(veri.kupon)) {
      kupon = veri.kupon.filter(function (k) {
        return k && typeof k.oran === "number" && Number.isFinite(k.oran) && k.macId && k.secimAd;
      });
    }
    if (veri.macSonuclari && typeof veri.macSonuclari === "object") {
      macSonuclari = veri.macSonuclari;
    }
  } catch (e) {
    sanalBakiye = 1000.0;
    oynananKuponlar = [];
    kupon = [];
    macSonuclari = {};
  }
}

function oranCevir(prob, minOran, maxOran) {
  const altSinir = typeof minOran === "number" ? minOran : 1.22;
  const ustSinir = typeof maxOran === "number" ? maxOran : 2.55;
  const temizProb = Math.max(0.14, Math.min(0.84, prob));
  const hamOran = (1.0 / temizProb) * KASA_MARJI;
  return Number(Math.max(altSinir, Math.min(ustSinir, hamOran)).toFixed(2));
}

function macTohumFarki(ev, dep, tuz) {
  const ek = typeof tuz === "number" ? tuz : 0;
  const metin = ev.id + "-" + dep.id + "-" + ek;
  let toplam = 0;
  for (let i = 0; i < metin.length; i++) {
    toplam = (toplam * 31 + metin.charCodeAt(i)) % 997;
  }
  return ((toplam / 997) - 0.5) * 0.09;
}

function macMarketleriniOlustur(ev, dep) {
  const eloFarki = dep.elo - ev.elo;
  const evEloGuc = 1.0 / (1.0 + Math.pow(10, eloFarki / 400.0));
  const depEloGuc = 1.0 - evEloGuc;

  const ortAgresiflik = (ev.agresiflik + dep.agresiflik) / 2;
  const ortDusunme = (ev.dusunerekOyun + dep.dusunerekOyun) / 2;
  const eslesmeFarki1 = macTohumFarki(ev, dep, 1);
  const eslesmeFarki2 = macTohumFarki(ev, dep, 2);
  const eslesmeFarki3 = macTohumFarki(ev, dep, 3);

  const beraberlikProb = Math.max(
    0.18,
    Math.min(0.38, 0.28 - (ortAgresiflik - 1.0) * 0.14 + (ortDusunme - 1.0) * 0.10 + eslesmeFarki1)
  );
  const patProb = Math.max(
    0.15,
    Math.min(0.30, 0.22 + (ortDusunme - 1.0) * 0.08 - (ortAgresiflik - 1.0) * 0.06 + eslesmeFarki2)
  );
  const kalanPay = 1.0 - (beraberlikProb + patProb);

  const agresifKayma = (ev.agresiflik - dep.agresiflik) * 0.06 + eslesmeFarki3 * 0.5;
  const evPay = Math.max(0.25, Math.min(0.75, evEloGuc + agresifKayma));
  const depPay = 1.0 - evPay;

  const evNetProb = evPay * kalanPay;
  const depNetProb = depPay * kalanPay;

  const evVezirKayipEgilimi =
    0.42 +
    (dep.agresiflik - 1.0) * 0.22 +
    (ev.agresiflik - 1.0) * 0.12 -
    (ev.dusunerekOyun - 1.0) * 0.10 +
    (depEloGuc - 0.5) * 0.18 +
    eslesmeFarki1;

  const depVezirKayipEgilimi =
    0.42 +
    (ev.agresiflik - 1.0) * 0.22 +
    (dep.agresiflik - 1.0) * 0.12 -
    (dep.dusunerekOyun - 1.0) * 0.10 +
    (evEloGuc - 0.5) * 0.18 +
    eslesmeFarki2;

  const vezirDusmedenBiterProb = Math.max(
    0.16,
    Math.min(0.42, 0.28 - (ortAgresiflik - 1.0) * 0.18 + (ortDusunme - 1.0) * 0.12 + eslesmeFarki3)
  );

  const kisaRokProb = Math.max(
    0.35,
    Math.min(0.66, 0.52 - (ortAgresiflik - 1.0) * 0.12 + (ortDusunme - 1.0) * 0.10 + eslesmeFarki2)
  );
  const uzunRokProb = Math.max(
    0.20,
    Math.min(0.44, 0.30 + (ortAgresiflik - 1.0) * 0.18 - (ortDusunme - 1.0) * 0.05 + eslesmeFarki1)
  );
  const roksuzProb = Math.max(
    0.20,
    Math.min(0.42, 0.30 + (ortAgresiflik - 1.0) * 0.10 - (ortDusunme - 1.0) * 0.08 + eslesmeFarki3)
  );

  const ilk5SahProb = Math.max(
    0.24,
    Math.min(0.56, 0.39 + (ortAgresiflik - 1.0) * 0.24 - (ortDusunme - 1.0) * 0.12 + eslesmeFarki1)
  );
  const ilk5SakinProb = Math.max(
    0.36,
    Math.min(0.68, 0.54 - (ortAgresiflik - 1.0) * 0.20 + (ortDusunme - 1.0) * 0.12 - eslesmeFarki1)
  );

  const terfiOlurProb = Math.max(
    0.22,
    Math.min(0.52, 0.35 + (ortDusunme - 1.0) * 0.20 - (ortAgresiflik - 1.0) * 0.12 + eslesmeFarki2)
  );
  const terfiOlmazProb = Math.max(
    0.40,
    Math.min(0.68, 0.56 - (ortDusunme - 1.0) * 0.16 + (ortAgresiflik - 1.0) * 0.10 - eslesmeFarki2)
  );

  const hafifTasIlkProb = Math.max(
    0.38,
    Math.min(0.68, 0.54 - (ortAgresiflik - 1.0) * 0.18 + (ortDusunme - 1.0) * 0.12 + eslesmeFarki3)
  );
  const agirTasIlkProb = Math.max(
    0.26,
    Math.min(0.56, 0.40 + (ortAgresiflik - 1.0) * 0.20 - (ortDusunme - 1.0) * 0.10 - eslesmeFarki3)
  );

  const catalUstProb = Math.max(
    0.24,
    Math.min(0.54, 0.37 + (ortAgresiflik - 1.0) * 0.24 - (ortDusunme - 1.0) * 0.08 + eslesmeFarki1)
  );
  const catalAltProb = Math.max(
    0.38,
    Math.min(0.66, 0.54 - (ortAgresiflik - 1.0) * 0.20 + (ortDusunme - 1.0) * 0.08 - eslesmeFarki1)
  );

  const tasKayip0Prob = Math.max(
    0.28,
    Math.min(0.62, 0.46 + (ortDusunme - 1.0) * 0.16 - (ortAgresiflik - 1.0) * 0.18 + eslesmeFarki2)
  );
  const tasKayip1Prob = Math.max(
    0.26,
    Math.min(0.54, 0.36 + eslesmeFarki1)
  );
  const tasKayip2UstProb = Math.max(
    0.18,
    Math.min(0.46, 0.26 + (ortAgresiflik - 1.0) * 0.22 - (ortDusunme - 1.0) * 0.12 + eslesmeFarki3)
  );

  const evBirDakikaAltProb = Math.max(
    0.24,
    Math.min(0.58, 0.40 + (ev.agresiflik - 1.0) * 0.24 - (ev.dusunerekOyun - 1.0) * 0.18 + eslesmeFarki1)
  );
  const depBirDakikaAltProb = Math.max(
    0.24,
    Math.min(0.58, 0.40 + (dep.agresiflik - 1.0) * 0.24 - (dep.dusunerekOyun - 1.0) * 0.18 + eslesmeFarki2)
  );
  const ikisiBirDakikaAltEvetProb = Math.max(
    0.18,
    Math.min(0.46, 0.28 + (ortAgresiflik - 1.0) * 0.22 - (ortDusunme - 1.0) * 0.16 + eslesmeFarki3)
  );
  const hicbiriBirDakikaAltHayirProb = Math.max(
    0.24,
    Math.min(0.62, 0.44 - (ortAgresiflik - 1.0) * 0.20 + (ortDusunme - 1.0) * 0.20 - eslesmeFarki3)
  );

  return {
    macId: ev.id + "-vs-" + dep.id,
    macBaslik: ev.ad + " (" + ev.elo + ") vs " + dep.ad + " (" + dep.elo + ")",
    ev: ev,
    dep: dep,
    marketler: [
      {
        baslik: "1. Maç Sonucu (1 - X - Pat - 2)",
        secenekler: [
          { ad: ev.ad + " Kazanır (1)", oran: oranCevir(evNetProb, 1.28, 2.35) },
          { ad: "Beraberlik (X)", oran: oranCevir(beraberlikProb, 1.45, 2.50) },
          { ad: "Pat Olur", oran: oranCevir(patProb, 1.65, 2.60) },
          { ad: dep.ad + " Kazanır (2)", oran: oranCevir(depNetProb, 1.28, 2.35) }
        ]
      },
      {
        baslik: "2. Vezirler Sağ Kalır mı? / İlk Vezir Kaybı",
        secenekler: [
          { ad: "İlk Vezir: " + ev.ad, oran: oranCevir(evVezirKayipEgilimi, 1.28, 2.30) },
          { ad: "İlk Vezir: " + dep.ad, oran: oranCevir(depVezirKayipEgilimi, 1.28, 2.30) },
          { ad: "Vezir Düşmeden / Takaslanmadan Biter", oran: oranCevir(vezirDusmedenBiterProb, 1.50, 2.60) }
        ]
      },
      {
        baslik: "3. İlk 10 Hamlede Rok Durumu",
        secenekler: [
          { ad: "Kısa Rok Atılır", oran: oranCevir(kisaRokProb, 1.22, 1.95) },
          { ad: "Uzun Rok Görülür", oran: oranCevir(uzunRokProb, 1.45, 2.45) },
          { ad: "İlk 10 Hamlede Rok Atılmaz", oran: oranCevir(roksuzProb, 1.48, 2.50) }
        ]
      },
      {
        baslik: "4. İlk 5 Hamlede Şah Çekilir mi?",
        secenekler: [
          { ad: "Evet, İlk 5 Hamlede Şah Çekilir", oran: oranCevir(ilk5SahProb, 1.35, 2.40) },
          { ad: "Hayır, İlk 5 Hamle Sakin", oran: oranCevir(ilk5SakinProb, 1.24, 2.05) }
        ]
      },
      {
        baslik: "5. Maçta Terfi (Piyon Çıkma) Görülür mü?",
        secenekler: [
          { ad: "Evet, Piyon Terfi Eder", oran: oranCevir(terfiOlurProb, 1.38, 2.45) },
          { ad: "Hayır, Terfi Olmaz", oran: oranCevir(terfiOlmazProb, 1.24, 2.00) }
        ]
      },
      {
        baslik: "6. İlk Düşen Ağır Taş Hangisi Olur?",
        secenekler: [
          { ad: "At veya Fil Düşer", oran: oranCevir(hafifTasIlkProb, 1.22, 1.98) },
          { ad: "Kale veya Vezir Düşer", oran: oranCevir(agirTasIlkProb, 1.32, 2.30) }
        ]
      },
      {
        baslik: "7. Çatal Sayısı (2.5 Alt / Üst)",
        secenekler: [
          { ad: "2.5 Alt (0, 1 veya 2 Çatal)", oran: oranCevir(catalAltProb, 1.24, 2.05) },
          { ad: "2.5 Üst (3+ Çatal)", oran: oranCevir(catalUstProb, 1.38, 2.45) }
        ]
      },
      {
        baslik: "8. İlk 5 Hamlede Taş Kaybı",
        secenekler: [
          { ad: "0 Taş Düşer", oran: oranCevir(tasKayip0Prob, 1.26, 2.15) },
          { ad: "1 Taş Düşer", oran: oranCevir(tasKayip1Prob, 1.32, 2.25) },
          { ad: "2+ Taş Düşer", oran: oranCevir(tasKayip2UstProb, 1.42, 2.50) }
        ]
      },
      {
        baslik: "9. Oyuncu Süresi: 1 Dakikanın Altına İner mi?",
        secenekler: [
          { ad: ev.ad + " 1 Dakikanın Altına İner", oran: oranCevir(evBirDakikaAltProb, 1.30, 2.35) },
          { ad: dep.ad + " 1 Dakikanın Altına İner", oran: oranCevir(depBirDakikaAltProb, 1.30, 2.35) },
          { ad: "İkisi de 1 Dakikanın Altına İner (Evet)", oran: oranCevir(ikisiBirDakikaAltEvetProb, 1.45, 2.55) },
          { ad: "Hiçbiri 1 Dakikanın Altına İnmez (Hayır)", oran: oranCevir(hicbiriBirDakikaAltHayirProb, 1.26, 2.15) }
        ]
      }
    ]
  };
}

function tumMaclariGetir() {
  const liste = [];
  for (let i = 0; i < oyuncular.length; i++) {
    for (let j = i + 1; j < oyuncular.length; j++) {
      liste.push(macMarketleriniOlustur(oyuncular[i], oyuncular[j]));
    }
  }
  return liste;
}

function karistir(dizi) {
  const kopya = dizi.slice();
  for (let i = kopya.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const gecici = kopya[i];
    kopya[i] = kopya[j];
    kopya[j] = gecici;
  }
  return kopya;
}

function macEnYuksekOraniBul(ev, dep) {
  const detay = macMarketleriniOlustur(ev, dep);
  let enYuksek = 0;
  detay.marketler.forEach(function (m) {
    m.secenekler.forEach(function (s) {
      if (s.oran > enYuksek) {
        enYuksek = s.oran;
      }
    });
  });
  return enYuksek.toFixed(2);
}

function oyuncuFiltresiniHazirla() {
  if (!oyuncuFiltreEl) return;
  oyuncuFiltreEl.innerHTML = '<option value="hepsi">Tüm Oyuncular (21 Maç)</option>';
  oyuncular.forEach(function (o) {
    const opt = document.createElement("option");
    opt.value = o.id;
    opt.textContent = o.ad + " (" + o.elo + ")";
    oyuncuFiltreEl.appendChild(opt);
  });

  oyuncuFiltreEl.addEventListener("change", function () {
    seciliOyuncuFiltresi = oyuncuFiltreEl.value;
    fiksturuOlustur();
  });
}

function celiskiBul(yeniBahis, hedefKupon) {
  const aktifListe = Array.isArray(hedefKupon) ? hedefKupon : kupon;
  const ayniMacBahisleri = aktifListe.filter(function (k) {
    return k.macId === yeniBahis.macId && k.marketBaslik !== yeniBahis.marketBaslik;
  });

  const vezirDusmezMi = function (secim) {
    return secim === "Vezir Düşmeden / Takaslanmadan Biter";
  };

  const kaleVeyaVezirDuserMi = function (secim) {
    return secim === "Kale veya Vezir Düşer";
  };

  for (let i = 0; i < ayniMacBahisleri.length; i++) {
    const mevcut = ayniMacBahisleri[i];
    const a = mevcut.secimAd;
    const b = yeniBahis.secimAd;

    if ((a === "Pat Olur" && b === "Beraberlik (X)") || (a === "Beraberlik (X)" && b === "Pat Olur")) {
      return '"' + b + '" seçimi, kupondaki "' + a + '" seçimiyle çelişir.';
    }

    if ((vezirDusmezMi(a) && kaleVeyaVezirDuserMi(b)) || (kaleVeyaVezirDuserMi(a) && vezirDusmezMi(b))) {
      return '"' + b + '" seçimi, kupondaki "' + a + '" seçimiyle çelişir.';
    }

    if (a.includes("Kazanır (1)")) {
      if (b.includes("Kazanır (2)") || b === "Beraberlik (X)" || b === "Pat Olur") {
        return '"' + a + '" seçili olduğu maçta "' + b + '" ile çelişir.';
      }
    }

    if (a.includes("Kazanır (2)")) {
      if (b.includes("Kazanır (1)") || b === "Beraberlik (X)" || b === "Pat Olur") {
        return '"' + a + '" seçili olduğu maçta "' + b + '" ile çelişir.';
      }
    }

    if (a === "Beraberlik (X)" || a === "Pat Olur") {
      if (b.includes("Kazanır (1)") || b.includes("Kazanır (2)")) {
        return '"' + a + '" seçili olduğu maçta "' + b + '" ile çelişir.';
      }
    }

    if (b.includes("Kazanır (1)")) {
      if (a.includes("Kazanır (2)") || a === "Beraberlik (X)" || a === "Pat Olur") {
        return '"' + b + '" seçimi, kupondaki "' + a + '" seçimiyle çelişir.';
      }
    }

    if (b.includes("Kazanır (2)")) {
      if (a.includes("Kazanır (1)") || a === "Beraberlik (X)" || a === "Pat Olur") {
        return '"' + b + '" seçimi, kupondaki "' + a + '" seçimiyle çelişir.';
      }
    }

    if (b === "Beraberlik (X)" || b === "Pat Olur") {
      if (a.includes("Kazanır (1)") || a.includes("Kazanır (2)")) {
        return '"' + b + '" seçimi, kupondaki "' + a + '" seçimiyle çelişir.';
      }
    }
  }

  return null;
}

function bakiyeGuncelleEkranda() {
  if (!bakiyeText) return;
  bakiyeText.textContent = sanalBakiye.toFixed(2) + " TL";
}

function fiksturuOlustur() {
  if (!macListesi) return;
  macListesi.innerHTML = "";
  const eslesmeler = [];

  for (let i = 0; i < oyuncular.length; i++) {
    for (let j = i + 1; j < oyuncular.length; j++) {
      const ev = oyuncular[i];
      const dep = oyuncular[j];
      if (
        seciliOyuncuFiltresi === "hepsi" ||
        ev.id === seciliOyuncuFiltresi ||
        dep.id === seciliOyuncuFiltresi
      ) {
        eslesmeler.push([ev, dep]);
      }
    }
  }

  let seciliKartEl = null;
  let seciliEslesme = null;

  eslesmeler.forEach(function (eslesme) {
    const ev = eslesme[0];
    const dep = eslesme[1];
    const macId = ev.id + "-vs-" + dep.id;
    const div = document.createElement("div");
    div.className = "mac-kart";
    const enYuksekOran = macEnYuksekOraniBul(ev, dep);

    const ustDiv = document.createElement("div");
    ustDiv.className = "mac-ust";

    const solBaslik = document.createElement("span");
    solBaslik.textContent = "♟️ " + ev.ad + " vs " + dep.ad;

    const sagRozet = document.createElement("span");
    sagRozet.className = "mac-rozet";
    sagRozet.textContent = "Max " + enYuksekOran + " • +9";

    ustDiv.appendChild(solBaslik);
    ustDiv.appendChild(sagRozet);

    const altDiv = document.createElement("div");
    altDiv.className = "mac-alt";

    const eloSpan = document.createElement("span");
    eloSpan.textContent = "Elo: " + ev.elo + " - " + dep.elo;

    const yonSpan = document.createElement("span");
    yonSpan.textContent = "Bahis Seç →";

    altDiv.appendChild(eloSpan);
    altDiv.appendChild(yonSpan);

    div.appendChild(ustDiv);
    div.appendChild(altDiv);

    div.addEventListener("click", function () {
      macSec(ev, dep, div);
      if (window.innerWidth <= 1100 && marketAlani) {
        marketAlani.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    macListesi.appendChild(div);

    if (aktifMac && aktifMac.macId === macId) {
      seciliKartEl = div;
      seciliEslesme = eslesme;
    }
  });

  if (eslesmeler.length > 0) {
    if (seciliEslesme && seciliKartEl) {
      macSec(seciliEslesme[0], seciliEslesme[1], seciliKartEl);
    } else {
      macSec(eslesmeler[0][0], eslesmeler[0][1], macListesi.firstElementChild);
    }
  } else {
    aktifMac = null;
    if (seciliMacBaslik) {
      seciliMacBaslik.textContent = "🎯 Karşılaşma Detayı";
    }
    if (oyuncuAnalizAlani) oyuncuAnalizAlani.innerHTML = "";
    if (marketAlani) marketAlani.innerHTML = "";
  }
}

function oyuncuAnaliziniCiz() {
  if (!aktifMac || !oyuncuAnalizAlani) return;
  oyuncuAnalizAlani.innerHTML = "";

  const kutu = document.createElement("div");
  kutu.className = "oyuncu-analiz-kutu";

  [
    { etiket: "Beyaz / Ev", o: aktifMac.ev },
    { etiket: "Siyah / Dep", o: aktifMac.dep }
  ].forEach(function (item) {
    const kart = document.createElement("div");
    kart.className = "oyuncu-profil-kart";

    const adSatir = document.createElement("div");
    adSatir.className = "oyuncu-profil-ad";
    adSatir.innerHTML = "<span>" + item.o.ad + " (" + item.o.elo + ")</span><span style='color:#94a3b8;font-size:0.72rem;'>" + item.etiket + "</span>";
    kart.appendChild(adSatir);

    const agrYuzde = Math.min(100, Math.round((item.o.agresiflik / 1.5) * 100));
    const dusYuzde = Math.min(100, Math.round((item.o.dusunerekOyun / 1.5) * 100));

    [
      { ad: "Agresiflik", deger: item.o.agresiflik.toFixed(2), yuzde: agrYuzde },
      { ad: "Düşünerek Oyun", deger: item.o.dusunerekOyun.toFixed(2), yuzde: dusYuzde }
    ].forEach(function (metrik) {
      const satir = document.createElement("div");
      satir.className = "profil-cubuk-satir";

      const ust = document.createElement("div");
      ust.className = "profil-cubuk-ust";
      ust.innerHTML = "<span>" + metrik.ad + "</span><strong>" + metrik.deger + "</strong>";

      const arka = document.createElement("div");
      arka.className = "profil-bar-arka";

      const doluluk = document.createElement("div");
      doluluk.className = "profil-bar-doluluk";
      doluluk.style.width = metrik.yuzde + "%";

      arka.appendChild(doluluk);
      satir.appendChild(ust);
      satir.appendChild(arka);
      kart.appendChild(satir);
    });

    kutu.appendChild(kart);
  });

  oyuncuAnalizAlani.appendChild(kutu);
}

function macSec(ev, dep, kartEl) {
  document.querySelectorAll(".mac-kart").forEach(function (k) {
    k.classList.remove("aktif");
  });
  if (kartEl) kartEl.classList.add("aktif");

  aktifMac = macMarketleriniOlustur(ev, dep);
  if (seciliMacBaslik) {
    seciliMacBaslik.textContent = "🎯 " + aktifMac.macBaslik + " — Özel Bahisler";
  }
  oyuncuAnaliziniCiz();
  marketleriCiz();
}

function marketleriCiz() {
  if (!aktifMac || !marketAlani) return;
  marketAlani.innerHTML = "";

  aktifMac.marketler.forEach(function (market) {
    const kutu = document.createElement("div");
    kutu.className = "market-kutu";

    const baslik = document.createElement("div");
    baslik.className = "market-baslik";
    baslik.textContent = market.baslik;
    kutu.appendChild(baslik);

    const grid = document.createElement("div");
    grid.className = "secenek-grid";

    market.secenekler.forEach(function (sec) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "oran-btn";

      const seciliMi = kupon.some(function (k) {
        return k.macId === aktifMac.macId && k.marketBaslik === market.baslik && k.secimAd === sec.ad;
      });
      if (seciliMi) btn.classList.add("secili");

      const adSpan = document.createElement("span");
      adSpan.textContent = sec.ad;

      const oranSpan = document.createElement("span");
      oranSpan.className = "oran-deger";
      oranSpan.textContent = sec.oran.toFixed(2);

      btn.appendChild(adSpan);
      btn.appendChild(oranSpan);

      btn.addEventListener("click", function () {
        kuponaEkleVeyaGuncelle({
          macId: aktifMac.macId,
          macBaslik: aktifMac.macBaslik,
          marketBaslik: market.baslik,
          secimAd: sec.ad,
          oran: sec.oran
        });
      });

      grid.appendChild(btn);
    });

    kutu.appendChild(grid);
    marketAlani.appendChild(kutu);
  });
}

function kuponaEkleVeyaGuncelle(yeniBahis) {
  const ayniMarketIndex = kupon.findIndex(function (k) {
    return k.macId === yeniBahis.macId && k.marketBaslik === yeniBahis.marketBaslik;
  });

  if (ayniMarketIndex !== -1 && kupon[ayniMarketIndex].secimAd === yeniBahis.secimAd) {
    kupon.splice(ayniMarketIndex, 1);
    marketleriCiz();
    kuponuGuncelle();
    durumKaydet();
    return;
  }

  const yedekKupon = kupon.slice();
  if (ayniMarketIndex !== -1) {
    kupon.splice(ayniMarketIndex, 1);
  }

  const celiskiMesaji = celiskiBul(yeniBahis);
  if (celiskiMesaji) {
    kupon = yedekKupon;
    alert("Çelişkili Bahis Engellendi!\n" + celiskiMesaji);
    return;
  }

  if (ayniMarketIndex !== -1) {
    kupon[ayniMarketIndex] = yeniBahis;
  } else {
    kupon.push(yeniBahis);
  }

  marketleriCiz();
  kuponuGuncelle();
  durumKaydet();
}

function bahisSil(index) {
  kupon.splice(index, 1);
  marketleriCiz();
  kuponuGuncelle();
  durumKaydet();
}

window.bahisSil = bahisSil;

function hazirKuponOlustur(mod) {
  const karisikMaclar = karistir(tumMaclariGetir());
  const yeniKupon = [];
  const hedefBahisSayisi = 3;

  for (let i = 0; i < karisikMaclar.length && yeniKupon.length < hedefBahisSayisi; i++) {
    const m = karisikMaclar[i];
    const karisikMarketler = karistir(m.marketler);

    for (let j = 0; j < karisikMarketler.length; j++) {
      const market = karisikMarketler[j];
      const uygunSecenekler =
        mod === "surpriz"
          ? market.secenekler.filter(function (s) {
              return s.oran >= 1.85;
            })
          : market.secenekler;

      const adayHavuzu = uygunSecenekler.length > 0 ? uygunSecenekler : market.secenekler;
      const rastgeleSec = adayHavuzu[Math.floor(Math.random() * adayHavuzu.length)];

      const adayBahis = {
        macId: m.macId,
        macBaslik: m.macBaslik,
        marketBaslik: market.baslik,
        secimAd: rastgeleSec.ad,
        oran: rastgeleSec.oran
      };

      const ayniMarketVar = yeniKupon.some(function (k) {
        return k.macId === adayBahis.macId && k.marketBaslik === adayBahis.marketBaslik;
      });

      if (!ayniMarketVar && !celiskiBul(adayBahis, yeniKupon)) {
        yeniKupon.push(adayBahis);
        break;
      }
    }
  }

  kupon = yeniKupon;
  marketleriCiz();
  kuponuGuncelle();
  durumKaydet();
}

function kuponuGuncelle() {
  if (!kuponSayi || !kuponListesi || !toplamOranEl || !olasiKazancEl) return;
  kuponSayi.textContent = String(kupon.length);

  if (kupon.length === 0) {
    kuponListesi.innerHTML = '<p style="color:#94a3b8; font-size:0.9rem;">Henüz oran seçmediniz.</p>';
    toplamOranEl.textContent = "1.00";
    olasiKazancEl.textContent = "0.00 tl";
    return;
  }

  kuponListesi.innerHTML = "";
  let carpimOran = 1.0;

  kupon.forEach(function (item, idx) {
    carpimOran *= item.oran;

    const div = document.createElement("div");
    div.className = "kupon-item";

    const silBtn = document.createElement("button");
    silBtn.type = "button";
    silBtn.className = "kupon-sil";
    silBtn.textContent = "✕";
    silBtn.addEventListener("click", function () {
      bahisSil(idx);
    });

    const macDiv = document.createElement("div");
    macDiv.style.fontWeight = "700";
    macDiv.style.color = "#f8fafc";
    macDiv.textContent = item.macBaslik;

    const marketDiv = document.createElement("div");
    marketDiv.style.color = "#94a3b8";
    marketDiv.style.fontSize = "0.78rem";
    marketDiv.textContent = item.marketBaslik;

    const altDiv = document.createElement("div");
    altDiv.style.marginTop = "5px";
    altDiv.style.paddingTop = "4px";
    altDiv.style.borderTop = "1px dashed rgba(250,204,21,0.18)";
    altDiv.style.display = "flex";
    altDiv.style.justifyContent = "space-between";
    altDiv.style.alignItems = "center";

    const secimSpan = document.createElement("span");
    secimSpan.style.color = "#fde047";
    secimSpan.style.fontWeight = "700";
    secimSpan.textContent = item.secimAd;

    const oranStrong = document.createElement("strong");
    oranStrong.style.color = "#fb923c";
    oranStrong.textContent = item.oran.toFixed(2);

    altDiv.appendChild(secimSpan);
    altDiv.appendChild(oranStrong);

    div.appendChild(silBtn);
    div.appendChild(macDiv);
    div.appendChild(marketDiv);
    div.appendChild(altDiv);

    kuponListesi.appendChild(div);
  });

  const hamTutar = tutarInput ? parseFloat(tutarInput.value) : 0;
  const tutar = Number.isFinite(hamTutar) && hamTutar > 0 ? hamTutar : 0;
  const kazanc = tutar * carpimOran;

  toplamOranEl.textContent = carpimOran.toFixed(2);
  olasiKazancEl.textContent = kazanc.toFixed(2) + " tl";
}

if (kuponTemizleBtn) {
  kuponTemizleBtn.addEventListener("click", function () {
    if (kupon.length === 0) return;
    kupon = [];
    marketleriCiz();
    kuponuGuncelle();
    durumKaydet();
  });
}

const hazirRastgeleBtn = document.getElementById("hazirRastgeleBtn");
if (hazirRastgeleBtn) {
  hazirRastgeleBtn.addEventListener("click", function () {
    hazirKuponOlustur("rastgele");
  });
}

const hazirSurprizBtn = document.getElementById("hazirSurprizBtn");
if (hazirSurprizBtn) {
  hazirSurprizBtn.addEventListener("click", function () {
    hazirKuponOlustur("surpriz");
  });
}

document.querySelectorAll(".hizli-tutar-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    if (!tutarInput) return;
    const deger = btn.getAttribute("data-tutar");
    if (deger === "tumu") {
      tutarInput.value = sanalBakiye > 0 ? String(Math.floor(sanalBakiye)) : "";
    } else {
      tutarInput.value = deger || "";
    }
    kuponuGuncelle();
  });
});

if (tutarInput) {
  tutarInput.addEventListener("input", kuponuGuncelle);
}

const kuponOynaBtnEl = document.getElementById("kuponOynaBtn");
if (kuponOynaBtnEl) {
  kuponOynaBtnEl.addEventListener("click", function () {
    if (kupon.length === 0) {
      alert("Önce en az bir bahis seçin!");
      return;
    }
    const tutar = tutarInput ? parseFloat(tutarInput.value) : 0;
    if (!Number.isFinite(tutar) || tutar <= 0 || tutar > sanalBakiye) {
      alert("Geçerli bir tutar girin veya bakiyenizi kontrol edin.");
      return;
    }

    let carpimOran = 1.0;
    kupon.forEach(function (b) {
      carpimOran *= b.oran;
    });
    const toplamOran = Number(carpimOran.toFixed(2));
    const olasiKazanc = Number((tutar * toplamOran).toFixed(2));

    sanalBakiye = Number((sanalBakiye - tutar).toFixed(2));
    bakiyeGuncelleEkranda();

    const yeniKupon = {
      kuponKodu: Math.random().toString(36).substring(2, 8).toUpperCase(),
      saat: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      }),
      bahisler: kupon.slice(),
      toplamOran: toplamOran,
      yatirilan: tutar.toFixed(2),
      olasiKazanc: olasiKazanc.toFixed(2),
      durum: "Beklemede",
      odemeYapildi: false
    };

    oynananKuponlar.unshift(yeniKupon);

    kupon = [];
    if (tutarInput) tutarInput.value = "";
    marketleriCiz();
    kuponuGuncelle();
    gecmisKuponlariCiz();
    kontrolSayfasiDurumunuCiz();
    durumKaydet();
  });
}

function kuponIadeEt(kuponKodu) {
  const index = oynananKuponlar.findIndex(function (k) {
    return k.kuponKodu === kuponKodu;
  });
  if (index === -1) return;

  const hedefKupon = oynananKuponlar[index];
  if (hedefKupon.durum === "İade Edildi" || hedefKupon.durum === "TUTTU" || hedefKupon.durum === "YATTI") {
    alert("Bu kupon için iade işlemi yapılamaz.");
    return;
  }

  const iadeTutari = parseFloat(hedefKupon.yatirilan) || 0;
  sanalBakiye = Number((sanalBakiye + iadeTutari).toFixed(2));
  oynananKuponlar.splice(index, 1);

  bakiyeGuncelleEkranda();
  gecmisKuponlariCiz();
  kontrolSayfasiDurumunuCiz();
  durumKaydet();
}

window.kuponIadeEt = kuponIadeEt;

const bonusBtnEl = document.getElementById("bonusBtn");
if (bonusBtnEl) {
  bonusBtnEl.addEventListener("click", function () {
    sanalBakiye = Number((sanalBakiye + 500).toFixed(2));
    bakiyeGuncelleEkranda();
    durumKaydet();
  });
}

const sifirlaBtnEl = document.getElementById("sifirlaBtn");
if (sifirlaBtnEl) {
  sifirlaBtnEl.addEventListener("click", function () {
    sanalBakiye = 1000.0;
    oynananKuponlar = [];
    kupon = [];
    macSonuclari = {};
    if (tutarInput) tutarInput.value = "";
    bakiyeGuncelleEkranda();
    marketleriCiz();
    kuponuGuncelle();
    gecmisKuponlariCiz();
    sonucFormunuDoldur();
    kontrolSayfasiDurumunuCiz();
    durumKaydet();
  });
}

function tekBahisKontrolEt(bahis, macKaydi) {
  if (!macKaydi || typeof macKaydi !== "object") return "Beklemede";
  const gercekSecim = macKaydi[bahis.marketBaslik];
  if (!gercekSecim || gercekSecim === "") return "Beklemede";
  return gercekSecim === bahis.secimAd ? "TUTTU" : "YATTI";
}

function kuponlariSonucKaydinaGoreDegerlendir() {
  if (!Array.isArray(oynananKuponlar) || oynananKuponlar.length === 0) {
    durumKaydet();
    gecmisKuponlariCiz();
    kontrolSayfasiDurumunuCiz();
    alert("Kupon yapmadınız!");
    return;
  }

  let yeniTuttuSayisi = 0;

  oynananKuponlar.forEach(function (k) {
    if (k.durum === "İade Edildi") return;

    const oncekiDurum = k.durum;
    let tumuTuttu = true;
    let herhangiYatti = false;

    k.bahisler.forEach(function (b) {
      const sonuc = tekBahisKontrolEt(b, macSonuclari[b.macId]);
      if (sonuc === "YATTI") {
        herhangiYatti = true;
        tumuTuttu = false;
      } else if (sonuc !== "TUTTU") {
        tumuTuttu = false;
      }
    });

    if (herhangiYatti) {
      k.durum = "YATTI";
    } else if (tumuTuttu && k.bahisler.length > 0) {
      k.durum = "TUTTU";
      if (!k.odemeYapildi) {
        const kazanc = parseFloat(k.olasiKazanc) || 0;
        sanalBakiye = Number((sanalBakiye + kazanc).toFixed(2));
        k.odemeYapildi = true;
        if (oncekiDurum !== "TUTTU") {
          yeniTuttuSayisi += 1;
        }
      }
    } else {
      k.durum = "Beklemede";
    }
  });

  bakiyeGuncelleEkranda();
  gecmisKuponlariCiz();
  kontrolSayfasiDurumunuCiz();
  durumKaydet();

  if (yeniTuttuSayisi > 0) {
    alert("Tebrikler! " + yeniTuttuSayisi + " kupon TUTTU ve kazanç bakiyene eklendi.");
  } else {
    alert("Maç sonucu kaydedildi ve tüm kuponlar kontrol edildi.");
  }
}

function kontrolSayfasiDurumunuCiz() {
  if (!kontrolKuponDurumlariEl) return;
  kontrolKuponDurumlariEl.innerHTML = "";

  if (!Array.isArray(oynananKuponlar) || oynananKuponlar.length === 0) {
    kontrolKuponDurumlariEl.innerHTML = '<p style="color:#94a3b8; font-size:0.84rem; margin:4px 0 0;">Henüz oynanmış kupon bulunmuyor.</p>';
    return;
  }

  oynananKuponlar.forEach(function (k) {
    const satir = document.createElement("div");
    satir.className = "gecmis-kupon";
    if (k.durum === "TUTTU") satir.classList.add("tuttu");
    if (k.durum === "YATTI") satir.classList.add("yatti");
    if (k.durum === "İade Edildi") satir.classList.add("iade");

    const ust = document.createElement("div");
    ust.style.display = "flex";
    ust.style.justifyContent = "space-between";
    ust.style.alignItems = "center";
    ust.style.fontWeight = "700";

    const sol = document.createElement("span");
    sol.textContent = "#" + k.kuponKodu + " • " + k.bahisler.length + " Bahis • Oran: " + Number(k.toplamOran).toFixed(2);

    const sag = document.createElement("span");
    sag.style.color = k.durum === "TUTTU" ? "#4ade80" : k.durum === "YATTI" ? "#fb7185" : "#fde047";
    sag.textContent = k.durum;

    ust.appendChild(sol);
    ust.appendChild(sag);
    satir.appendChild(ust);
    kontrolKuponDurumlariEl.appendChild(satir);
  });
}

function sonucMacSecicisiniHazirla() {
  if (!sonucMacSeciciEl) return;
  sonucMacSeciciEl.innerHTML = "";
  const tumMaclar = tumMaclariGetir();

  tumMaclar.forEach(function (m) {
    const opt = document.createElement("option");
    opt.value = m.macId;
    opt.textContent = m.macBaslik;
    sonucMacSeciciEl.appendChild(opt);
  });

  sonucMacSeciciEl.addEventListener("change", sonucFormunuDoldur);
  sonucFormunuDoldur();
}

function sonucFormunuDoldur() {
  if (!sonucMacSeciciEl || !sonucFormAlanlariEl) return;
  const seciliMacId = sonucMacSeciciEl.value;
  const tumMaclar = tumMaclariGetir();
  const macObj = tumMaclar.find(function (m) {
    return m.macId === seciliMacId;
  });
  if (!macObj) return;

  const kayitliSonuc = macSonuclari[macObj.macId] || {};
  sonucFormAlanlariEl.innerHTML = "";

  macObj.marketler.forEach(function (market) {
    const kutu = document.createElement("div");
    kutu.className = "sonuc-alan-kutu";

    const etiket = document.createElement("label");
    etiket.textContent = market.baslik;

    const secimKutusu = document.createElement("select");
    secimKutusu.className = "filtre-select";
    secimKutusu.setAttribute("data-market", market.baslik);

    const bosOpt = document.createElement("option");
    bosOpt.value = "";
    bosOpt.textContent = "— Seçilmedi / İzlenmedi —";
    secimKutusu.appendChild(bosOpt);

    market.secenekler.forEach(function (sec) {
      const opt = document.createElement("option");
      opt.value = sec.ad;
      opt.textContent = sec.ad;
      if (kayitliSonuc[market.baslik] === sec.ad) {
        opt.selected = true;
      }
      secimKutusu.appendChild(opt);
    });

    kutu.appendChild(etiket);
    kutu.appendChild(secimKutusu);
    sonucFormAlanlariEl.appendChild(kutu);
  });
}

if (sonucuKaydetVeKontrolEtBtn) {
  sonucuKaydetVeKontrolEtBtn.addEventListener("click", function () {
    if (!Array.isArray(oynananKuponlar) || oynananKuponlar.length === 0) {
      alert("Kupon yapmadınız!");
      return;
    }

    if (!sonucMacSeciciEl || !sonucFormAlanlariEl) return;
    const seciliMacId = sonucMacSeciciEl.value;
    if (!seciliMacId) return;

    const yeniKayit = macSonuclari[seciliMacId] ? Object.assign({}, macSonuclari[seciliMacId]) : {};
    sonucFormAlanlariEl.querySelectorAll("select[data-market]").forEach(function (sel) {
      const mBaslik = sel.getAttribute("data-market");
      if (mBaslik) {
        yeniKayit[mBaslik] = sel.value;
      }
    });

    macSonuclari[seciliMacId] = yeniKayit;
    kuponlariSonucKaydinaGoreDegerlendir();
  });
}

function gecmisKuponlariCiz() {
  if (!gecmisKuponlarEl) return;
  if (!oynananKuponlar || oynananKuponlar.length === 0) {
    gecmisKuponlarEl.innerHTML = '<p style="color:#94a3b8; font-size:0.8rem;">Henüz oynanmış kupon yok.</p>';
    return;
  }

  gecmisKuponlarEl.innerHTML = "";

  oynananKuponlar.forEach(function (k) {
    const iadeMi = k.durum === "İade Edildi";
    const tuttuMu = k.durum === "TUTTU";
    const yattiMi = k.durum === "YATTI";

    const kart = document.createElement("div");
    kart.className = "gecmis-kupon";
    if (iadeMi) kart.classList.add("iade");
    if (tuttuMu) kart.classList.add("tuttu");
    if (yattiMi) kart.classList.add("yatti");

    const ust = document.createElement("div");
    ust.style.display = "flex";
    ust.style.justifyContent = "space-between";
    ust.style.fontWeight = "700";

    const kodSpan = document.createElement("span");
    kodSpan.textContent = "#" + k.kuponKodu + " (" + k.saat + ")";

    const oranSpan = document.createElement("span");
    oranSpan.style.color = "#facc15";
    oranSpan.textContent = "Oran: " + Number(k.toplamOran).toFixed(2);

    ust.appendChild(kodSpan);
    ust.appendChild(oranSpan);

    const detayDiv = document.createElement("div");
    detayDiv.style.color = "#94a3b8";
    detayDiv.style.margin = "4px 0";
    detayDiv.textContent = k.bahisler.length + " Bahis • Yatırılan: " + k.yatirilan + " Tl";

    const detayListe = document.createElement("div");
    detayListe.className = "kupon-detay-liste";

    k.bahisler.forEach(function (b) {
      const bDurum = tekBahisKontrolEt(b, macSonuclari[b.macId]);
      const satir = document.createElement("div");
      satir.className = "bahis-durum-satir";

      const sol = document.createElement("span");
      sol.textContent = b.secimAd;

      const sag = document.createElement("span");
      if (bDurum === "TUTTU") {
        sag.className = "bahis-tuttu";
        sag.textContent = "✓ TUTTU";
      } else if (bDurum === "YATTI") {
        sag.className = "bahis-yatti";
        sag.textContent = "✕ YATTI";
      } else {
        sag.className = "bahis-beklemede";
        sag.textContent = "⏳ Beklemede";
      }

      satir.appendChild(sol);
      satir.appendChild(sag);
      detayListe.appendChild(satir);
    });

    const altDiv = document.createElement("div");
    altDiv.className = "gecmis-alt";

    const kazancSpan = document.createElement("span");
    kazancSpan.style.color = iadeMi ? "#cbd5e1" : yattiMi ? "#fb7185" : "#fde047";
    kazancSpan.style.fontWeight = "700";
    if (iadeMi) {
      kazancSpan.textContent = "İade Alındı: +" + k.yatirilan + " Tl";
    } else if (tuttuMu) {
      kazancSpan.textContent = "Kazanılan: +" + k.olasiKazanc + " tl";
    } else if (yattiMi) {
      kazancSpan.textContent = "Kaybedilen: -" + k.yatirilan + " tl";
    } else {
      kazancSpan.textContent = "Olası Kazanç: " + k.olasiKazanc + " tl";
    }

    altDiv.appendChild(kazancSpan);

    if (iadeMi) {
      const rozet = document.createElement("span");
      rozet.className = "rozet-iade";
      rozet.textContent = "İADE EDİLDİ";
      altDiv.appendChild(rozet);
    } else if (tuttuMu) {
      const rozet = document.createElement("span");
      rozet.className = "rozet-tuttu";
      rozet.textContent = "TUTTU";
      altDiv.appendChild(rozet);
    } else if (yattiMi) {
      const rozet = document.createElement("span");
      rozet.className = "rozet-yatti";
      rozet.textContent = "YATTI";
      altDiv.appendChild(rozet);
    } else {
      const iadeBtn = document.createElement("button");
      iadeBtn.type = "button";
      iadeBtn.className = "btn-iade";
      iadeBtn.textContent = "↩ İade Et";
      iadeBtn.addEventListener("click", function () {
        kuponIadeEt(k.kuponKodu);
      });
      altDiv.appendChild(iadeBtn);
    }

    kart.appendChild(ust);
    kart.appendChild(detayDiv);
    kart.appendChild(detayListe);
    kart.appendChild(altDiv);
    gecmisKuponlarEl.appendChild(kart);
  });
}

function uygulamayiBaslat() {
  durumYukle();
  oyuncuFiltresiniHazirla();
  bakiyeGuncelleEkranda();
  fiksturuOlustur();
  kuponuGuncelle();
  gecmisKuponlariCiz();
  sonucMacSecicisiniHazirla();
  kontrolSayfasiDurumunuCiz();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", uygulamayiBaslat);
} else {
  uygulamayiBaslat();
}
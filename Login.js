// Menyimpan status peran yang aktif di form login (default: "pengguna")
let roleAktif = "pengguna";

// Fungsi pembantu singkat untuk mengambil elemen HTML berdasarkan ID
const el = (id) => document.getElementById(id);

// Mengubah tampilan form login secara dinamis saat tombol tab Pengguna atau Admin diklik
function pilihRole(role) {
  roleAktif = role; // Memperbarui state peran yang sedang dipilih
  const isAdmin = role === "admin"; // Mengecek apakah peran yang dipilih adalah admin (true/false)

  // Menambah atau menghapus class CSS "active" pada tombol tab Admin dan Pengguna
  el("btnRoleAdmin")?.classList.toggle("active", isAdmin);
  el("btnRolePengguna")?.classList.toggle("active", !isAdmin);

  // Mengubah teks judul, subjudul, label, placeholder, dan tombol submit sesuai peran aktif
  el("loginTitle").innerText = isAdmin ? "Masuk Admin" : "Masuk";
  el("loginSubtitle").innerText = isAdmin
    ? "Silakan masuk ke panel pengelola Perpus Kece."
    : "Silakan masuk ke akun Perpus Kece Anda.";
  el("labelIdentity").innerText = isAdmin ? "Email atau ID Admin" : "Email atau Nomor Anggota";
  el("inputIdentity").placeholder = isAdmin ? "admin@perpuskece.id" : "nama@email.com";
  el("btnSubmitLogin").innerText = isAdmin ? "Masuk sebagai Admin" : "Masuk sebagai Pengguna";
}

// Fitur intip password untuk menyembunyikan atau menampilkan karakter kata sandi
function toggleSandi() {
  const inputPass = el("inputPassword"); // Mengambil elemen input password
  const isHidden = inputPass.type === "password"; // Mengecek apakah sandi sedang tersembunyi

  // Mengubah tipe input antara "text" dan "password"
  inputPass.type = isHidden ? "text" : "password";
  // Mengganti ikon mata Bootstrap Icons agar sesuai dengan kondisi tampilan sandi
  el("eyeIcon").classList.replace(isHidden ? "bi-eye" : "bi-eye-slash", isHidden ? "bi-eye-slash" : "bi-eye");
}

// Memproses validasi login, menyimpan sesi ke localStorage, dan mengarahkan ke halaman tujuan
function prosesLogin(event) {
  event.preventDefault(); // Mencegah reload halaman bawaan form HTML saat submit
  const emailOrId = el("inputIdentity").value.trim(); // Mengambil teks identitas dan menghapus spasi berlebih
  if (!emailOrId) return; // Hentikan proses jika input identitas kosong

  localStorage.setItem("perpusRole", roleAktif); // Menyimpan peran aktif ke penyimpanan browser

  if (roleAktif === "admin") {
    localStorage.setItem("perpusAdmin", emailOrId); // Menyimpan sesi login khusus Admin
    window.location.assign("./Admin.html"); // Mengarahkan ke halaman dashboard Admin
  } else {
    localStorage.setItem("perpusUser", emailOrId); // Menyimpan sesi login khusus Pengguna
    daftarkanPenggunaKeAdmin(emailOrId); // Menyinkronkan data akun pengguna ke database Admin
    window.location.assign("./Halamanutama.html"); // Mengarahkan ke halaman utama Pengguna
  }
}

// Mencatat pengguna yang login ke daftar anggota Admin secara otomatis (real-time)
function daftarkanPenggunaKeAdmin(identitas) {
  // Mengambil data daftar anggota dari localStorage (atau array kosong jika belum ada)
  const daftarAnggota = JSON.parse(localStorage.getItem("daftarAnggotaPerpus")) || [];
  
  // Membuat nama tampilan otomatis dari potongan depan email (contoh: "rasya.muh@mail.com" -> "Rasya Muh")
  const namaOtomatis = identitas.includes("@")
    ? identitas.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : identitas;

  // Mencari apakah akun sudah pernah terdaftar di daftar anggota Admin
  const idxAda = daftarAnggota.findIndex(
    (u) => u.email.toLowerCase() === identitas.toLowerCase() || u.nama.toLowerCase() === identitas.toLowerCase()
  );

  if (idxAda !== -1) {
    // Jika akun sudah ada dan tidak dibanned, ubah statusnya menjadi "Online"
    if (daftarAnggota[idxAda].status !== "Banned") daftarAnggota[idxAda].status = "Online";
  } else {
    // Jika pengguna baru, tambahkan objek profil lengkap ke urutan paling atas daftar anggota Admin
    daftarAnggota.unshift({
      nama: namaOtomatis,
      email: identitas,
      peran: identitas.endsWith(".ac.id") ? "Mahasiswa" : "Umum", // Deteksi peran otomatis dari domain email
      status: "Online",
      tglGabung: new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }),
      pinjamanText: "Tidak meminjam",
      bukuDipinjam: [],
      riwayatBuku: []
    });
  }

  // Menyimpan kembali daftar anggota yang telah diperbarui ke localStorage
  localStorage.setItem("daftarAnggotaPerpus", JSON.stringify(daftarAnggota));
}
// app.js
require('dotenv').config();

const express = require('express');
const PDFDocument = require('pdfkit');
const nodemailer = require('nodemailer');

const app = express();
app.use(express.json());

// ========== FAKE BD DE USUARIOS (solo para pruebas) ==========
const FAKE_USERS = [
  { _id: '1', nombre: 'Juan', email: 'juan@test.com', edad: 25, activo: true,  createdAt: new Date() },
  { _id: '2', nombre: 'Ana',  email: 'ana@test.com',  edad: 30, activo: false, createdAt: new Date() }
];

const Usuario = {
  async findById(id) {
    return FAKE_USERS.find(u => u._id === id) || null;
  },
  async countDocuments() {
    return FAKE_USERS.length;
  }
};

// ========== CONFIGURAR NODEMAILER ==========
const transporter = nodemailer.createTransport({
  host: 'sandbox.smtp.mailtrap.io',
  port: 587,              // o 2525, según te diga Mailtrap
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS
  }
});

// ========== RUTA: PDF SIMPLE POR USUARIO ==========
app.get('/api/pdf/reporte/:id', async (req, res) => {
  try {
    const usuario = await Usuario.findById(req.params.id);

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const doc = new PDFDocument();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=reporte-${usuario.nombre}.pdf`
    );

    doc.pipe(res);

    // Título
    doc.fontSize(25).text('Reporte de Usuario', { align: 'center' });
    doc.moveDown();

    // Línea
    doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
    doc.moveDown();

    // Info usuario
    doc.fontSize(14).text(`Nombre: ${usuario.nombre}`);
    doc.text(`Email: ${usuario.email}`);
    doc.text(`Edad: ${usuario.edad || 'No especificada'}`);
    doc.text(`Estado: ${usuario.activo ? 'Activo' : 'Inactivo'}`);
    doc.text(`Fecha de registro: ${usuario.createdAt.toLocaleDateString()}`);

    doc.moveDown();

    // Caja de estadísticas
    const y = doc.y;
    doc.rect(50, y, 500, 100).stroke();
    doc.fontSize(12).text('Estadísticas de Actividad', 60, y + 10);
    doc
      .fontSize(10)
      .text('• Logins totales: 45', 60, y + 30)
      .text('• Último acceso: Hoy', 60, y + 50)
      .text('• Puntos: 1,250', 60, y + 70);

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// ========== RUTA: PDF DASHBOARD ==========
app.get('/api/pdf/dashboard', async (req, res) => {
  try {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=dashboard.pdf');

    doc.pipe(res);

    doc.fontSize(20).fillColor('#E04F00').text('Dashboard Mensual', {
      align: 'center'
    });
    doc.moveDown();

    const stats = await Usuario.countDocuments();

    doc.fontSize(14).fillColor('black');
    doc.text(`Total de usuarios: ${stats}`);

    // Ejemplo para imagen/logo:
    // doc.image('logo.png', 50, 50, { width: 100 });

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// ========== RUTA: GENERAR Y ENVIAR PDF POR EMAIL ==========
app.post('/api/enviar-reporte', async (req, res) => {
  try {
    // Usuario “fake” usando TU correo
    const usuario = {
      nombre: 'Prueba',
      email: 'johanikaros@gmail.com'   // ← pon aquí tu correo real
    };

    const doc = new PDFDocument();
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', async () => {
      const pdfBuffer = Buffer.concat(chunks);

      await transporter.sendMail({
        from: `"Mi App" <${process.env.EMAIL_USER}>`,
        to: usuario.email,                 // se envía a tu correo
        subject: 'Tu reporte mensual',
        text: 'Adjunto encontrarás tu reporte',
        attachments: [
          {
            filename: 'reporte.pdf',
            content: pdfBuffer
          }
        ]
      });

      res.json({
        exito: true,
        mensaje: 'Reporte enviado por email'
      });
    });

    // Contenido del PDF
    doc.fontSize(20).text('Reporte Mensual');
    doc.moveDown();
    doc.fontSize(14).text(`Hola ${usuario.nombre},`);
    doc.text('Este es tu reporte del mes de prueba.');
    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});


// ========== LEVANTAR SERVIDOR ==========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor escuchando en puerto ${PORT}`);
});

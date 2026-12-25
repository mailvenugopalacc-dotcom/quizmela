/** Email over SMTP (any provider). Without SMTP_URL, MAIL_FROM and APP_URL, email features are off. */
import nodemailer from "nodemailer";

export const mailReady = () => !!(process.env.SMTP_URL && process.env.MAIL_FROM && process.env.APP_URL);
/** Links are built from APP_URL only; the request's Host header could be forged. */
export const appLink = (path: string) => `${process.env.APP_URL!.replace(/\/$/, "")}${path}`;

export async function sendMail(to: string, subject: string, text: string) {
  await nodemailer.createTransport(process.env.SMTP_URL!).sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}

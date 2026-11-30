import { Request, Response, NextFunction, RequestHandler } from 'express';
import pool from '../db/pool';
import { AuthRequest } from '../middleware/auth';
import { sendCreativeRequestAdminAlert } from '../services/emailService';
import { notifyAdmins, createNotification } from '../services/notificationService';


export const submitCreativeRequest : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  try {
    const {
      business_name,
      contact_phone,
      ad_type,        // 'image' | 'video' | 'animated'
      description,    // what the ad should say / show
      target_audience,
      preferred_dates,
      budget_range,
      reference_links, // optional inspiration links
    } = req.body;

    if (!business_name || !contact_phone || !description) {
      res.status(400).json({ message: 'Business name, phone, and description are required' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO creative_requests (
        user_id, business_name, contact_phone, ad_type,
        description, target_audience, preferred_dates,
        budget_range, reference_links, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pending')
      RETURNING *`,
      [
        authReq.user?.id,
        business_name,
        contact_phone,
        ad_type || 'image',
        description,
        target_audience,
        preferred_dates,
        budget_range,
        reference_links,
      ]
    );

    // Client PII/business info should route to real admin accounts, not a
    // hardcoded personal inbox — matches the pattern already used for new
    // ad creative uploads (query real admins, email each one).
    notifyAdmins({
      type: 'new_creative_review',
      title: 'New creative service request',
      body: `${business_name} submitted a creative request. Contact: ${contact_phone}`,
      link: '/admin/requests',
    });
    pool.query("SELECT email FROM users WHERE role = 'admin'").then(({ rows }) => {
      rows.forEach(({ email }) => sendCreativeRequestAdminAlert(
        email, business_name, ad_type || 'image', description, contact_phone
      ).catch(e => console.error('Failed to send admin creative alert:', e)));
    }).catch(console.error);

    res.status(201).json({
      message: 'Creative request submitted! The Bems team will contact you within 24 hours.',
      request: result.rows[0],
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getMyCreativeRequests : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  try {
    const result = await pool.query(
      'SELECT * FROM creative_requests WHERE user_id = $1 ORDER BY created_at DESC',
      [authReq.user?.id]
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllCreativeRequests : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (authReq.user?.role !== 'admin') { res.status(403).json({ message: 'Admin only' }); return; }
  try {
    const result = await pool.query(
      `SELECT cr.*, u.name as user_name, u.email as user_email
       FROM creative_requests cr
       LEFT JOIN users u ON cr.user_id = u.id
       ORDER BY cr.created_at DESC`
    );
    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ message: 'Server error' });
  }
};

const VALID_CREATIVE_REQUEST_STATUSES = new Set(['pending', 'in_progress', 'completed', 'cancelled']);

export const updateCreativeRequestStatus : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (authReq.user?.role !== 'admin') { res.status(403).json({ message: 'Admin only' }); return; }
  try {
    const { status, admin_notes } = req.body;
    if (!VALID_CREATIVE_REQUEST_STATUSES.has(status)) {
      res.status(400).json({ message: "Status must be one of: pending, in_progress, completed, cancelled" });
      return;
    }
    const result = await pool.query(
      'UPDATE creative_requests SET status=$1, admin_notes=$2 WHERE id=$3 RETURNING *',
      [status, admin_notes, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const sendCreativeRequestInvoice: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (authReq.user?.role !== 'admin') {
    res.status(403).json({ message: 'Admin only' });
    return;
  }
  try {
    const { id } = req.params;
    const { amount, due_date, note } = req.body;
    const numAmount = Number(amount);

    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      res.status(400).json({ message: 'Valid invoice amount is required' });
      return;
    }

    const reqRes = await pool.query(
      `SELECT cr.*, u.name as user_name, u.email as user_email
       FROM creative_requests cr
       LEFT JOIN users u ON cr.user_id = u.id
       WHERE cr.id = $1`,
      [id]
    );

    const requestRow = reqRes.rows[0];
    if (!requestRow) {
      res.status(404).json({ message: 'Creative request not found' });
      return;
    }

    const invoiceRef = `INV-CR-${Date.now().toString().slice(-6)}`;
    const invoiceSummary = `Invoice ${invoiceRef}: ₦${numAmount.toLocaleString()}${due_date ? ` (Due: ${due_date})` : ''}${note ? ` — ${note}` : ''}`;

    const nextStatus = requestRow.status === 'pending' ? 'in_progress' : requestRow.status;
    const updatedRes = await pool.query(
      `UPDATE creative_requests
       SET status = $1,
           admin_notes = CASE
             WHEN admin_notes IS NULL OR admin_notes = '' THEN $2
             ELSE admin_notes || E'\n' || $2
           END
       WHERE id = $3
       RETURNING *`,
      [nextStatus, invoiceSummary, id]
    );

    if (requestRow.user_id) {
      createNotification({
        user_id: requestRow.user_id,
        type: 'creative_invoice',
        title: `Creative Service Invoice (${invoiceRef})`,
        body: `Studio Arella sent an invoice of ₦${numAmount.toLocaleString()} for your "${requestRow.ad_type || 'creative'}" request (${requestRow.business_name}).${note ? ` Note: ${note}` : ''}`,
        link: '/finances',
      });
    }

    res.json({
      message: `Invoice ${invoiceRef} (₦${numAmount.toLocaleString()}) sent to ${requestRow.business_name || requestRow.user_name || 'client'}'s inbox.`,
      invoice_ref: invoiceRef,
      request: updatedRes.rows[0],
    });
  } catch (err: any) {
    console.error('sendCreativeRequestInvoice error:', err);
    res.status(500).json({ message: 'Failed to send invoice' });
  }
};

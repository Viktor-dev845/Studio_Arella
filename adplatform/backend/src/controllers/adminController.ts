import { Request, Response, NextFunction, RequestHandler } from 'express';
import pool from '../db/pool';
import { AuthRequest } from '../middleware/auth';

// Guard: admin only — accepts plain Request and casts internally
const adminOnly = (req: Request, res: Response): boolean => {
  const authReq = req as AuthRequest;
  if (authReq.user?.role !== 'admin') {
    res.status(403).json({ message: 'Admin access required' });
    return false;
  }
  return true;
};

import { createNotification } from '../services/notificationService';

export const getPlatformStats : RequestHandler = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const range = String(req.query.range || 'all').toLowerCase();
    let dateFilter = '';
    if (range === 'week') {
      dateFilter = `created_at >= NOW() - INTERVAL '7 days'`;
    } else if (range === 'month') {
      dateFilter = `created_at >= DATE_TRUNC('month', NOW())`;
    } else if (range === '30d') {
      dateFilter = `created_at >= NOW() - INTERVAL '30 days'`;
    }

    const whereClause = dateFilter ? `WHERE ${dateFilter}` : '';
    const andClause = dateFilter ? `AND ${dateFilter}` : '';

    const [
      users,
      campaigns,
      bookings,
      podcastBookings,
      screens,
      revenue,
      podcastRevenue,
      recentUsers,
      pendingAdsRes,
      pendingRequestsRes,
      leadsRes,
      trendRes,
      txStatsRes,
    ] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM users ${whereClause}`),
      pool.query(`SELECT COUNT(*) FROM campaigns ${whereClause}`),
      pool.query(`SELECT COUNT(*) FROM bookings ${whereClause}`),
      pool.query(`SELECT COUNT(*) FROM podcast_bookings ${whereClause}`),
      pool.query('SELECT COUNT(*) FROM screens'),
      pool.query(`SELECT COALESCE(SUM(total_cost),0) as total FROM bookings WHERE status IN ('active','ended','completed','confirmed') ${andClause}`),
      pool.query(`SELECT COALESCE(SUM(total_cost),0) as total FROM podcast_bookings WHERE status IN ('confirmed','completed') ${andClause}`),
      pool.query(`SELECT id, name, email, role, COALESCE(credits, 0) as credits, created_at FROM users ORDER BY created_at DESC LIMIT 6`),
      pool.query("SELECT COUNT(*) FROM ads WHERE status = 'pending'").catch(() => ({ rows: [{ count: '0' }] })),
      pool.query("SELECT COUNT(*) FROM creative_requests WHERE status = 'pending'").catch(() => ({ rows: [{ count: '0' }] })),
      pool.query("SELECT COUNT(*) FROM ad_leads").catch(() => ({ rows: [{ count: '0' }] })),
      pool.query(`
        WITH days AS (
          SELECT generate_series(
            DATE_TRUNC('day', NOW() - INTERVAL '6 days'),
            DATE_TRUNC('day', NOW()),
            INTERVAL '1 day'
          )::date AS day
        ),
        daily_bookings AS (
          SELECT DATE_TRUNC('day', created_at)::date AS day, COUNT(*)::int AS cnt, COALESCE(SUM(total_cost), 0)::numeric AS rev
          FROM bookings
          WHERE created_at >= NOW() - INTERVAL '7 days'
          GROUP BY 1
        ),
        daily_podcasts AS (
          SELECT DATE_TRUNC('day', created_at)::date AS day, COUNT(*)::int AS cnt, COALESCE(SUM(total_cost), 0)::numeric AS rev
          FROM podcast_bookings
          WHERE created_at >= NOW() - INTERVAL '7 days'
          GROUP BY 1
        )
        SELECT
          d.day,
          TO_CHAR(d.day, 'Dy') AS label,
          COALESCE(db.cnt, 0) + COALESCE(dp.cnt, 0) AS bookings_count,
          COALESCE(db.rev, 0) + COALESCE(dp.rev, 0) AS revenue_total
        FROM days d
        LEFT JOIN daily_bookings db ON db.day = d.day
        LEFT JOIN daily_podcasts dp ON dp.day = d.day
        ORDER BY d.day ASC
      `).catch(() => ({ rows: [] })),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status IN ('completed', 'success', 'paid'))::int AS completed
        FROM transactions
        ${whereClause}
      `).catch(() => ({ rows: [{ total: 0, completed: 0 }] })),
    ]);

    const adBookingsCount = parseInt(bookings.rows[0].count) || 0;
    const podcastBookingsCount = parseInt(podcastBookings.rows[0].count) || 0;
    const campaignsCount = parseInt(campaigns.rows[0].count) || 0;
    const txTotal = Number(txStatsRes.rows[0]?.total || 0);
    const txCompleted = Number(txStatsRes.rows[0]?.completed || 0);
    const completedRate = txTotal > 0 ? Math.round((txCompleted / txTotal) * 100) : 0;

    res.json({
      range,
      users: parseInt(users.rows[0].count) || 0,
      campaigns: campaignsCount,
      bookings: adBookingsCount + podcastBookingsCount,
      screens: parseInt(screens.rows[0].count) || 0,
      revenue: (parseFloat(revenue.rows[0].total) || 0) + (parseFloat(podcastRevenue.rows[0].total) || 0),
      recent_users: recentUsers.rows,
      pending_ads: parseInt(pendingAdsRes.rows[0].count) || 0,
      pending_requests: parseInt(pendingRequestsRes.rows[0].count) || 0,
      leads_count: parseInt(leadsRes.rows[0].count) || 0,
      booking_trend: trendRes.rows.map((r: any) => ({
        day: String(r.label || '').trim(),
        date: r.day,
        bookings: Number(r.bookings_count || 0),
        revenue: Number(r.revenue_total || 0),
      })),
      analytics_breakdown: {
        ad_bookings: adBookingsCount,
        campaigns: campaignsCount,
        podcast_bookings: podcastBookingsCount,
        completed_rate: completedRate,
        total_transactions: txTotal,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllUsers : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 20, role } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    let query = `SELECT id, name, email, role, credits, avatar, created_at FROM users`;
    const params: any[] = [];
    if (role) { params.push(role); query += ` WHERE role = $1`; }
    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), offset);
    const result = await pool.query(query, params);
    const count = await pool.query('SELECT COUNT(*) FROM users');
    res.json({ users: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// Combines screen-ad bookings and podcast studio bookings into one list —
// this page presents itself as "all bookings on the platform", so it needs
// to actually include both booking types, not just screen ads.
export const getAllBookings : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const result = await pool.query(
      `SELECT * FROM (
         SELECT b.id, b.booking_number, 'ad' as booking_type, b.total_cost, b.status,
                b.start_time, b.end_time, b.created_at, u.name as user_name, u.email as user_email,
                s.name as screen_name, c.name as campaign_name
         FROM bookings b
         LEFT JOIN users u ON b.user_id = u.id
         LEFT JOIN screens s ON b.screen_id = s.id
         LEFT JOIN campaigns c ON b.campaign_id = c.id
         UNION ALL
         SELECT pb.id, pb.booking_number, 'podcast' as booking_type, pb.total_cost, pb.status,
                pb.start_time, pb.end_time, pb.created_at, u.name as user_name, u.email as user_email,
                NULL as screen_name, pb.package_type as campaign_name
         FROM podcast_bookings pb
         LEFT JOIN users u ON pb.user_id = u.id
       ) combined
       ORDER BY COALESCE(start_time, created_at) DESC LIMIT $1 OFFSET $2`,
      [Number(limit), offset]
    );
    const count = await pool.query(
      `SELECT (SELECT COUNT(*) FROM bookings) + (SELECT COUNT(*) FROM podcast_bookings) as total`
    );
    res.json({ bookings: result.rows, total: parseInt(count.rows[0].total) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAdminBookingDetails : RequestHandler = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const bookingType = String(req.query.type || '').toLowerCase();

    const queryPodcast = async () => {
      const podRes = await pool.query(
        `SELECT pb.*,
                'podcast' as booking_type,
                u.name as user_name,
                u.business_name as user_business_name,
                u.email as user_email,
                u.avatar as user_avatar,
                (pb.series_id IS NOT NULL) as is_recurring
         FROM podcast_bookings pb
         LEFT JOIN users u ON pb.user_id = u.id
         WHERE pb.id = $1`,
        [id]
      );
      return podRes.rows[0] || null;
    };

    const queryAd = async () => {
      const adRes = await pool.query(
        `SELECT b.*,
                'ad' as booking_type,
                u.name as user_name,
                u.business_name as user_business_name,
                u.email as user_email,
                u.avatar as user_avatar,
                s.name as screen_name,
                s.location as screen_location,
                c.name as campaign_name,
                c.description as campaign_description,
                c.budget as campaign_budget,
                c.start_date as campaign_start_date,
                c.end_date as campaign_end_date,
                a.title as creative_title,
                a.description as creative_description,
                ((SELECT COUNT(*) FROM booking_slots bs WHERE bs.booking_id = b.id) > 1 OR b.campaign_id IS NOT NULL) as is_recurring
         FROM bookings b
         LEFT JOIN users u ON b.user_id = u.id
         LEFT JOIN screens s ON b.screen_id = s.id
         LEFT JOIN campaigns c ON b.campaign_id = c.id
         LEFT JOIN ads a ON b.ad_id = a.id
         WHERE b.id = $1`,
        [id]
      );
      return adRes.rows[0] || null;
    };

    let booking = null;
    if (bookingType === 'podcast') {
      booking = (await queryPodcast()) || (await queryAd());
    } else if (bookingType === 'ad') {
      booking = (await queryAd()) || (await queryPodcast());
    } else {
      booking = (await queryPodcast()) || (await queryAd());
    }

    if (!booking) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    res.json({ booking });
  } catch (err: any) {
    if (err?.code === '22P02') {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }
    console.error('getAdminBookingDetails error:', err);
    res.status(500).json({ message: 'Failed to load booking details' });
  }
};

export const updateAdminBookingStatus : RequestHandler = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const bookingType = String(req.body?.type || req.query?.type || '').toLowerCase();

    const activatePodcast = async () => {
      const podRes = await pool.query(
        `UPDATE podcast_bookings
         SET status = 'confirmed', updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      const row = podRes.rows[0];
      if (!row) return null;
      if (row.user_id) {
        createNotification({
          user_id: row.user_id,
          type: 'booking_updated',
          title: 'Studio session started',
          body: `Your podcast studio session ${row.booking_number} is now active.`,
          link: '/bookings?tab=podcast',
        });
      }
      return { ...row, booking_type: 'podcast' };
    };

    const activateAd = async () => {
      const adRes = await pool.query(
        `UPDATE bookings
         SET status = 'active'
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      const row = adRes.rows[0];
      if (!row) return null;
      await pool
        .query(
          `UPDATE booking_slots SET status = 'active', locked_until = NULL WHERE booking_id = $1`,
          [id]
        )
        .catch(() => {});
      if (row.campaign_id) {
        await pool
          .query(
            `UPDATE campaigns SET status = 'active' WHERE id = $1 AND status = 'pending'`,
            [row.campaign_id]
          )
          .catch(() => {});
      }
      if (row.user_id) {
        createNotification({
          user_id: row.user_id,
          type: 'booking_updated',
          title: 'Booking activated',
          body: `Your screen ad booking ${row.booking_number} is now active.`,
          link: '/bookings',
        });
      }
      return { ...row, booking_type: 'ad' };
    };

    let updated = null;
    if (bookingType === 'podcast') {
      updated = (await activatePodcast()) || (await activateAd());
    } else if (bookingType === 'ad') {
      updated = (await activateAd()) || (await activatePodcast());
    } else {
      updated = (await activatePodcast()) || (await activateAd());
    }

    if (!updated) {
      res.status(404).json({ message: 'Booking not found' });
      return;
    }

    res.json({
      booking: updated,
      message: 'Session started successfully',
    });
  } catch (err) {
    console.error('updateAdminBookingStatus error:', err);
    res.status(500).json({ message: 'Failed to start session' });
  }
};

export const deleteAdminBooking : RequestHandler = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const bookingType = String(req.query.type || '').toLowerCase();

    if (bookingType === 'podcast') {
      const delPod = await pool.query('DELETE FROM podcast_bookings WHERE id = $1 RETURNING id', [id]);
      if (delPod.rows[0]) {
        res.json({ message: 'Podcast booking deleted successfully' });
        return;
      }
    } else if (bookingType === 'ad') {
      const delAd = await pool.query('DELETE FROM bookings WHERE id = $1 RETURNING id', [id]);
      if (delAd.rows[0]) {
        res.json({ message: 'Booking deleted successfully' });
        return;
      }
    } else {
      const delAd = await pool.query('DELETE FROM bookings WHERE id = $1 RETURNING id', [id]);
      if (delAd.rows[0]) {
        res.json({ message: 'Booking deleted successfully' });
        return;
      }
      const delPod = await pool.query('DELETE FROM podcast_bookings WHERE id = $1 RETURNING id', [id]);
      if (delPod.rows[0]) {
        res.json({ message: 'Podcast booking deleted successfully' });
        return;
      }
    }

    res.status(404).json({ message: 'Booking not found' });
  } catch (err) {
    console.error('deleteAdminBooking error:', err);
    res.status(500).json({ message: 'Failed to delete booking' });
  }
};

export const getAllCampaigns : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const result = await pool.query(
      `SELECT c.*,
              u.name as user_name,
              u.email as user_email,
              COUNT(DISTINCT b.id) as booking_count,
              COUNT(DISTINCT a.id) as ad_count,
              COALESCE((SELECT SUM(b2.total_cost) FROM bookings b2 WHERE b2.campaign_id = c.id AND b2.status IN ('active','ended','completed')), 0) as spent
       FROM campaigns c
       LEFT JOIN users u ON c.user_id = u.id
       LEFT JOIN bookings b ON b.campaign_id = c.id
       LEFT JOIN ads a ON a.campaign_id = c.id
       GROUP BY c.id, u.name, u.email
       ORDER BY c.created_at DESC LIMIT $1 OFFSET $2`,
      [Number(limit), offset]
    );
    const count = await pool.query('SELECT COUNT(*) FROM campaigns');
    res.json({ campaigns: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getCampaignDetails : RequestHandler = async (req, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const campRes = await pool.query(
      `SELECT c.*,
              u.name as user_name,
              u.email as user_email,
              COUNT(DISTINCT b.id) as booking_count,
              COUNT(DISTINCT a.id) as ad_count,
              COALESCE((SELECT SUM(b2.total_cost) FROM bookings b2 WHERE b2.campaign_id = c.id AND b2.status IN ('active','ended','completed')), 0) as spent
       FROM campaigns c
       LEFT JOIN users u ON c.user_id = u.id
       LEFT JOIN bookings b ON b.campaign_id = c.id
       LEFT JOIN ads a ON a.campaign_id = c.id
       WHERE c.id = $1
       GROUP BY c.id, u.name, u.email`,
      [id]
    );

    if (!campRes.rows[0]) {
      res.status(404).json({ message: 'Campaign not found' });
      return;
    }

    const materialsRes = await pool.query(
      `SELECT DISTINCT a.id, a.title, a.description, a.media_url, a.file_url,
              a.file_type, a.media_type, a.duration_seconds, a.status, a.created_at
       FROM ads a
       LEFT JOIN bookings b ON b.ad_id = a.id
       WHERE a.campaign_id = $1 OR b.campaign_id = $1
       ORDER BY a.created_at DESC`,
      [id]
    );

    res.json({
      campaign: campRes.rows[0],
      materials: materialsRes.rows,
    });
  } catch (err) {
    console.error('getCampaignDetails error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllScreens : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    const result = await pool.query(
      `SELECT s.*, u.name as owner_name, u.email as owner_email
       FROM screens s
       LEFT JOIN users u ON s.owner_id = u.id
       ORDER BY s.created_at DESC LIMIT $1 OFFSET $2`,
      [Number(limit), offset]
    );
    const count = await pool.query('SELECT COUNT(*) FROM screens');
    res.json({ screens: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateUserRole : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { role } = req.body;
    const validRoles = ['advertiser', 'admin', 'screen_owner'];
    if (!validRoles.includes(role)) { res.status(400).json({ message: 'Invalid role' }); return; }
    const result = await pool.query(
      `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name, email, role`,
      [role, req.params.id]
    );
    if (!result.rows[0]) { res.status(404).json({ message: 'User not found' }); return; }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllTransactions : RequestHandler = async (req, res) => {
    const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 20 } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 1000);
    const offset = (Math.max(Number(page) || 1, 1) - 1) * safeLimit;
    const result = await pool.query(
      `SELECT t.*,
              u.name as user_name,
              u.business_name as user_business_name,
              u.email as user_email
       FROM transactions t
       LEFT JOIN users u ON t.user_id = u.id
       ORDER BY t.created_at DESC LIMIT $1 OFFSET $2`,
      [safeLimit, offset]
    );
    const count = await pool.query('SELECT COUNT(*) FROM transactions');
    res.json({ transactions: result.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAllPodcastBookings : RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { page = 1, limit = 50, status, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    const conditions: string[] = [];
    const params: any[] = [];

    if (status && ['confirmed', 'completed', 'cancelled', 'pending'].includes(String(status).toLowerCase())) {
      params.push(String(status).toLowerCase());
      conditions.push(`pb.status = $${params.length}`);
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const pIdx = params.length;
      conditions.push(`(pb.booking_number ILIKE $${pIdx} OR u.name ILIKE $${pIdx} OR u.email ILIKE $${pIdx} OR pb.notes ILIKE $${pIdx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const query = `
      SELECT pb.*, u.name as user_name, u.email as user_email
      FROM podcast_bookings pb
      LEFT JOIN users u ON pb.user_id = u.id
      ${whereClause}
      ORDER BY pb.start_time DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const result = await pool.query(query, [...params, Number(limit), offset]);

    const countQuery = `
      SELECT COUNT(*) 
      FROM podcast_bookings pb
      LEFT JOIN users u ON pb.user_id = u.id
      ${whereClause}
    `;
    const countRes = await pool.query(countQuery, params);

    const countsRes = await pool.query(
      `SELECT
         COUNT(*) as all_count,
         COUNT(*) FILTER (WHERE status = 'confirmed') as confirmed_count,
         COUNT(*) FILTER (WHERE status = 'completed') as completed_count,
         COUNT(*) FILTER (WHERE status = 'cancelled') as cancelled_count,
         COUNT(*) FILTER (WHERE status = 'pending') as pending_count
       FROM podcast_bookings`
    );

    const counts = {
      all: parseInt(countsRes.rows[0]?.all_count || '0'),
      confirmed: parseInt(countsRes.rows[0]?.confirmed_count || '0'),
      completed: parseInt(countsRes.rows[0]?.completed_count || '0'),
      cancelled: parseInt(countsRes.rows[0]?.cancelled_count || '0'),
      pending: parseInt(countsRes.rows[0]?.pending_count || '0'),
    };

    res.json({
      bookings: result.rows,
      total: parseInt(countRes.rows[0]?.count || '0'),
      counts
    });
  } catch (err) {
    console.error('getAllPodcastBookings error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const updatePodcastBookingStatus: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { status, reason, notes, refund = false } = req.body;

    if (!['confirmed', 'completed', 'cancelled', 'in_progress'].includes(status)) {
      res.status(400).json({ message: 'Invalid status' });
      return;
    }

    await client.query('BEGIN');

    const bookingRes = await client.query(
      `SELECT pb.*, u.name as user_name, u.email as user_email, u.credits
       FROM podcast_bookings pb
       LEFT JOIN users u ON pb.user_id = u.id
       WHERE pb.id = $1 FOR UPDATE`,
      [id]
    );

    if (!bookingRes.rows[0]) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Podcast booking not found' });
      return;
    }

    const booking = bookingRes.rows[0];
    const prevStatus = booking.status;
    let refundAmount = 0;

    if (status === 'cancelled') {
      if (refund && Number(booking.total_cost) > 0) {
        refundAmount = Number(booking.total_cost);
        await client.query('UPDATE users SET credits = credits + $1 WHERE id = $2', [refundAmount, booking.user_id]);
        await client.query(
          `INSERT INTO transactions (user_id, type, source, amount, description, reference)
           VALUES ($1, 'refund', 'podcast_booking_cancellation', $2, $3, $4)`,
          [booking.user_id, refundAmount, `Refund for cancelled podcast session ${booking.booking_number}`, booking.id]
        );
      }

      await client.query(
        `UPDATE podcast_bookings
         SET status = 'cancelled',
             cancelled_at = NOW(),
             cancellation_reason = $1,
             refund_amount = $2,
             notes = COALESCE($3, notes),
             updated_at = NOW()
         WHERE id = $4`,
        [reason || 'Cancelled by admin', refundAmount, notes || null, booking.id]
      );

      createNotification({
        user_id: booking.user_id,
        type: 'booking_cancelled',
        title: 'Studio session cancelled',
        body: refundAmount > 0
          ? `Your podcast session ${booking.booking_number} was cancelled by admin. ₦${refundAmount.toLocaleString()} has been credited to your wallet.`
          : `Your podcast session ${booking.booking_number} was cancelled by admin. Reason: ${reason || 'Admin cancellation'}`,
        link: '/bookings?tab=podcast',
      });
    } else if (status === 'completed') {
      await client.query(
        `UPDATE podcast_bookings
         SET status = 'completed',
             notes = COALESCE($1, notes),
             updated_at = NOW()
         WHERE id = $2`,
        [notes || null, booking.id]
      );

      createNotification({
        user_id: booking.user_id,
        type: 'booking_completed',
        title: 'Podcast session completed',
        body: `Your studio recording session ${booking.booking_number} (${booking.package_type}) has been marked as completed by the Studio Arella team.`,
        link: '/bookings?tab=podcast',
      });
    } else {
      // confirmed or other status
      await client.query(
        `UPDATE podcast_bookings
         SET status = $1,
             notes = COALESCE($2, notes),
             updated_at = NOW()
         WHERE id = $3`,
        [status, notes || null, booking.id]
      );

      createNotification({
        user_id: booking.user_id,
        type: 'booking_updated',
        title: 'Studio session updated',
        body: `Your studio session ${booking.booking_number} status has been updated to "${status}".`,
        link: '/bookings?tab=podcast',
      });
    }

    // Insert audit log
    await client.query(
      `INSERT INTO audit_logs (admin_id, admin_name, action_type, entity_type, entity_id, before_state, after_state)
       VALUES ($1, $2, $3, 'podcast_booking', $4, $5, $6)`,
      [
        authReq.user?.id,
        authReq.user?.email || 'admin',
        `PODCAST_${status.toUpperCase()}`,
        booking.id,
        JSON.stringify({ status: prevStatus }),
        JSON.stringify({ status, notes, refundAmount, reason })
      ]
    );

    await client.query('COMMIT');

    const updatedRes = await pool.query(
      `SELECT pb.*, u.name as user_name, u.email as user_email
       FROM podcast_bookings pb
       LEFT JOIN users u ON pb.user_id = u.id
       WHERE pb.id = $1`,
      [id]
    );

    res.json({
      booking: updatedRes.rows[0],
      message: `Podcast booking marked as ${status}${refundAmount > 0 ? ` (₦${refundAmount.toLocaleString()} refunded to wallet)` : ''}`
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('updatePodcastBookingStatus error:', err);
    res.status(500).json({ message: 'Failed to update podcast booking' });
  } finally {
    client.release();
  }
};

export const adjustUserCredits: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  const client = await pool.connect();
  try {
    const { amount, type = 'credit', reason = 'Admin adjustment' } = req.body;
    const numAmount = Math.abs(parseFloat(amount));

    if (isNaN(numAmount) || numAmount <= 0) {
      res.status(400).json({ message: 'Valid positive amount is required' });
      return;
    }

    await client.query('BEGIN');
    const userRes = await client.query('SELECT id, name, email, credits FROM users WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (!userRes.rows[0]) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const currentCredits = parseFloat(userRes.rows[0].credits || '0');
    let newCredits = currentCredits;
    if (type === 'credit') {
      newCredits = currentCredits + numAmount;
    } else {
      if (currentCredits < numAmount) {
        await client.query('ROLLBACK');
        res.status(400).json({ message: `Insufficient user balance. Current balance is ₦${currentCredits.toLocaleString()}` });
        return;
      }
      newCredits = currentCredits - numAmount;
    }

    const updatedUserRes = await client.query(
      `UPDATE users SET credits = $1 WHERE id = $2 RETURNING id, name, email, role, credits`,
      [newCredits, req.params.id]
    );

    const ref = `ADM-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    await client.query(
      `INSERT INTO transactions (user_id, type, source, amount, description, reference)
       VALUES ($1, $2, 'admin_adjustment', $3, $4, $5)`,
      [
        req.params.id,
        type === 'credit' ? 'credit' : 'debit',
        numAmount,
        reason || (type === 'credit' ? 'Admin credit topup' : 'Admin credit deduction'),
        ref,
      ]
    );

    await client.query('COMMIT');

    createNotification({
      user_id: req.params.id,
      type: type === 'credit' ? 'payment_received' : 'payment_refunded',
      title: type === 'credit' ? 'Credits Added to Wallet' : 'Credits Deducted from Wallet',
      body: type === 'credit'
        ? `₦${numAmount.toLocaleString()} has been credited to your wallet by platform admin: ${reason}`
        : `₦${numAmount.toLocaleString()} was deducted from your wallet by platform admin: ${reason}`,
      link: '/finances',
    });

    res.json({
      message: `User balance adjusted successfully. New balance: ₦${newCredits.toLocaleString()}`,
      user: updatedUserRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('adjustUserCredits error:', err);
    res.status(500).json({ message: 'Failed to adjust user credits' });
  } finally {
    client.release();
  }
};

export const getUserDetails: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const userRes = await pool.query(
      `SELECT id, name, first_name, last_name, email, role, credits, business_name, phone, avatar, location, created_at, email_verified
       FROM users WHERE id = $1`,
      [id]
    );

    if (!userRes.rows[0]) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const user = userRes.rows[0];

    // Fetch aggregate statistics for this user
    const [bookingsRes, podcastBookingsRes, transactionsRes, paymentsRes, latestServiceRes] = await Promise.all([
      pool.query(`SELECT COUNT(*) as count FROM bookings WHERE user_id = $1`, [id]).catch(() => ({ rows: [{ count: '0' }] })),
      pool.query(`SELECT COUNT(*) as count FROM podcast_bookings WHERE user_id = $1`, [id]).catch(() => ({ rows: [{ count: '0' }] })),
      pool.query(`SELECT COUNT(*) as count FROM transactions WHERE user_id = $1`, [id]).catch(() => ({ rows: [{ count: '0' }] })),
      pool.query(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = $1 AND type = 'debit'`, [id]).catch(() => ({ rows: [{ total: '0' }] })),
      pool.query(`SELECT package_type FROM (
        SELECT 'Advert placement' as package_type, created_at FROM campaigns WHERE user_id = $1
        UNION ALL
        SELECT package_type, created_at FROM podcast_bookings WHERE user_id = $1
      ) s ORDER BY created_at DESC LIMIT 1`, [id]).catch(() => ({ rows: [] }))
    ]);

    const noOfBookings = parseInt(bookingsRes.rows[0]?.count || '0') + parseInt(podcastBookingsRes.rows[0]?.count || '0');
    const transactionsCount = parseInt(transactionsRes.rows[0]?.count || '0');
    const totalPayments = parseFloat(paymentsRes.rows[0]?.total || '0');
    const serviceRequest = latestServiceRes.rows[0]?.package_type || 'Advert placement';

    res.json({
      user,
      accounts: {
        no_of_bookings: noOfBookings,
        total_wallet_balance: parseFloat(user.credits || '0'),
        service_request: serviceRequest,
        transactions: transactionsCount,
        payments: totalPayments,
      }
    });
  } catch (err) {
    console.error('getUserDetails error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteUser: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    if (authReq.user?.id === id) {
      res.status(400).json({ message: 'Cannot remove your own admin account' });
      return;
    }
    const checkRes = await pool.query('SELECT id, role FROM users WHERE id = $1', [id]);
    if (!checkRes.rows[0]) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    await pool.query('DELETE FROM users WHERE id = $1', [id]);
    res.json({ message: 'User removed successfully' });
  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  }
};

export const getUserTransactions: RequestHandler = async (req, res) => {
  const authReq = req as AuthRequest;
  if (!adminOnly(req, res)) return;
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC`,
      [id]
    );
    res.json({ transactions: result.rows });
  } catch (err) {
    console.error('getUserTransactions error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};



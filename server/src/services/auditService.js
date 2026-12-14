const { AuditLog, Notification } = require('../models');

async function logAudit({ user, action, entityType, entityId = '', description = '', changes = null, ipAddress = '' }, session = null) {
  const payload = {
    actor: user?._id || null,
    actorName: user?.name || 'System',
    actorRole: user?.role || 'System',
    action,
    entityType,
    entityId: String(entityId || ''),
    description,
    changes,
    ipAddress,
  };
  if (session) {
    await AuditLog.create([payload], { session });
  } else {
    await AuditLog.create(payload);
  }
}

async function createNotification({ recipientUser = null, recipientRole = null, title, message, category = 'SYSTEM', link = '', metadata = {} }, session = null) {
  const payload = { recipientUser, recipientRole, title, message, category, link, metadata };
  if (session) {
    await Notification.create([payload], { session });
  } else {
    await Notification.create(payload);
  }
}

module.exports = { logAudit, createNotification };

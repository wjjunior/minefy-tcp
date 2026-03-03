export const defaultAlertEmailTemplate = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{alertType}} Alert - Minefy</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background-color: #f5f5f5;
    }
    .container {
      background-color: #ffffff;
      border-radius: 8px;
      padding: 30px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #e0e0e0;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .logo {
      font-size: 24px;
      font-weight: bold;
      color: #1976d2;
    }
    .alert-badge {
      display: inline-block;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: bold;
      text-transform: uppercase;
      margin-bottom: 20px;
    }
    .alert-critical {
      background-color: #ffebee;
      color: #c62828;
    }
    .alert-warning {
      background-color: #fff3e0;
      color: #ef6c00;
    }
    .alert-info {
      background-color: #e3f2fd;
      color: #1565c0;
    }
    .details {
      background-color: #f8f9fa;
      border-radius: 6px;
      padding: 20px;
      margin: 20px 0;
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid #e0e0e0;
    }
    .detail-row:last-child {
      border-bottom: none;
    }
    .detail-label {
      font-weight: 600;
      color: #666;
    }
    .detail-value {
      color: #333;
    }
    .footer {
      text-align: center;
      margin-top: 30px;
      padding-top: 20px;
      border-top: 1px solid #e0e0e0;
      font-size: 12px;
      color: #999;
    }
    .button {
      display: inline-block;
      background-color: #1976d2;
      color: #ffffff;
      text-decoration: none;
      padding: 12px 24px;
      border-radius: 4px;
      margin-top: 20px;
    }
    .button:hover {
      background-color: #1565c0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">⚡ Minefy Alert System</div>
    </div>
    
    <div style="text-align: center;">
      <span class="alert-badge {{severityClass}}">{{severity}} Alert</span>
    </div>
    
    <h2 style="text-align: center; color: #333;">{{alertTitle}}</h2>
    
    <p style="text-align: center; color: #666;">
      An alert was triggered for your fleet operation.
    </p>
    
    <div class="details">
      <div class="detail-row">
        <span class="detail-label">Alert Type</span>
        <span class="detail-value">{{alertType}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Vehicle</span>
        <span class="detail-value">{{vehicleName}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Device ID</span>
        <span class="detail-value">{{deviceId}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Operation</span>
        <span class="detail-value">{{operationName}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Triggered Value</span>
        <span class="detail-value">{{triggerValue}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Location</span>
        <span class="detail-value">{{location}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Timestamp</span>
        <span class="detail-value">{{timestamp}}</span>
      </div>
    </div>
    
    <div style="text-align: center;">
      <a href="{{dashboardUrl}}" class="button">View in Dashboard</a>
    </div>
    
    <div class="footer">
      <p>This is an automated alert from the Minefy Fleet Management System.</p>
      <p>If you wish to modify your alert preferences, please contact your administrator.</p>
      <p style="margin-top: 10px;">
        <strong>Minefy</strong> - Intelligent Fleet Management
      </p>
    </div>
  </div>
</body>
</html>
`;

export function renderAlertEmailTemplate(
  template: string,
  data: Record<string, string>,
): string {
  let rendered = template;
  for (const [key, value] of Object.entries(data)) {
    rendered = rendered.replace(new RegExp(`{{${key}}}`, 'g'), value);
  }
  return rendered;
}

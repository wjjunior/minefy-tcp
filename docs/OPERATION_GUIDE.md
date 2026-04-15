# Operations Guide - Minefy Platform

## 1. Introduction

The Minefy platform is a real-time fleet tracking system designed for mining operations, factories, and distribution centers. It lets you monitor vehicles on the map, configure automatic alerts, create virtual fences (geofences), and generate fleet performance reports.

This guide covers the platform's main features from an operational standpoint.

---

## 2. User Profiles

The platform has 5 access profiles:

| Profile | Description | Main access |
|--------|-----------|-----------------|
| **super_admin** | Minefy team. Manages all tenants (client companies), users, and has a full system view. | Admin panel, all tenants |
| **owner** | Client company owner. Manages operations, vehicles, devices, and alerts for their organization. | Tenant admin panel, dashboard |
| **admin** | Operations manager. Similar to owner, with scope limited to specific operations. | Admin panel (limited scope), dashboard |
| **operator** | Control-room operator. Monitors vehicles in real time and manages alerts. | Dashboard, alerts |
| **viewer** | Read-only. Read access to the dashboard and reports. | Dashboard (read-only) |

---

## 3. Super Admin: Initial Setup

### 3.1 Create a Tenant (Client Company)

1. Open the side menu and click **Tenants**
2. Click the **New Tenant** button in the top-right corner
3. Fill in the form:
   - **Name** (required) -- company name, e.g. "Mining XYZ"
   - **CNPJ** (optional) -- company tax ID, e.g. "12.345.678/0001-90" or 14 digits
   - **Email** (optional) -- company contact email, e.g. "contact@mining.com"
   - **Phone** (optional) -- contact phone, e.g. "(11) 99999-9999"
   - **Settings (JSON)** (optional) -- extra settings in JSON format, e.g. `{"timezone": "America/Sao_Paulo", "language": "pt-BR"}`
4. Click **Create Tenant**

### 3.2 Manage Tenants

On the tenant list you can:

- **Search** tenants via the "Search tenants..." field
- **Filter by status**: All, Active, Suspended, Cancelled
- **Edit** -- change the tenant's name, email, and phone
- **Suspend** -- temporarily suspend the tenant's access
- **Cancel** -- cancel the tenant
- **Delete** -- permanently remove the tenant

The table shows: Name, Email, Status, Users, Operations, and Devices for each tenant.

### 3.3 Create the First Owner User

After creating the tenant, create a user with the **owner** profile so the client can access the platform and configure their operations.

---

## 4. Owner: Configuring the Operation

### 4.1 Create an Operation

An operation represents a work site (mine, factory, distribution center).

1. In the side menu, click **Operations**
2. Click **New Operation**
3. Fill in the form:
   - **Name** (required) -- e.g. "North Operation"
   - **Type** -- Mining, Factory, Distribution, or Other
   - **Status** -- Active or Inactive
   - **Address** -- physical location, e.g. "Highway BR-101, KM 123, Sao Paulo - SP"
   - **Timezone** -- select the operation's timezone (default: America/Sao_Paulo)
4. Click **Create Operation**

After creating the operation, you can define its working area and center on the map from the details page.

### 4.2 Approve Pending GPS Devices

When a GPS device connects to the server for the first time, it automatically shows up in the device list with status **Pending**. You need to approve it before it starts receiving telemetry.

1. In the side menu, click **Devices**
2. Pending devices appear with a yellow banner: "X device(s) awaiting approval"
3. Click the **Approve** button next to the pending device
4. In the confirmation dialog, verify the information (IMEI, first seen, last seen)
5. Click **Approve and Activate**

You can also filter devices by status: Active, Pending, Suspended, or Decommissioned.

### 4.3 Link Devices to Vehicles

After approving a device, link it to a vehicle so tracking data shows up on the map.

1. In the **Devices** list, click the action menu (three dots) on the device
2. Select **Link Vehicle**
3. Choose the vehicle from the dropdown
4. Click **Save**

To unlink, select "No vehicle (unlink)" from the same option.

### 4.4 Create and Manage Vehicles

1. In the side menu, click **Vehicles**
2. Click **New Vehicle**
3. Fill in the data: plate, model, year, color, chassis
4. Attach the vehicle to an operation

On the vehicle list you can:

- **Search** by plate or model
- **Filter by status**: Active, Inactive, Maintenance
- **Edit** vehicle data
- **Transfer** vehicles between operations -- select one or more vehicles and click **Transfer**, then choose the destination operation
- **Delete** vehicles

The table shows: Plate, Model, Status, Operation, Linked device.

---

## 5. Real-Time Monitoring

### 5.1 Main Dashboard

The dashboard is the main monitoring screen. Open it from the **Real-Time Map** menu (Dashboard).

The header shows vehicle summaries:
- **X online** (green) -- vehicles transmitting data
- **X offline** (grey) -- vehicles with no communication
- **X total** -- total vehicles in the operation

### 5.2 Operation Selector

In the left sidebar, use the **operation selector** to choose which operation to monitor. When you select an operation, the map and data are filtered to that operation.

### 5.3 Viewing Vehicles on the Map

Vehicles appear on the map with colored indicators:

| Color | Status | Description |
|-----|--------|-----------|
| Green | Moving | Vehicle in motion (speed > 2 km/h) |
| Yellow | Idle (engine on) | Vehicle stopped but with recent communication |
| Grey | Offline | No communication for more than 5 minutes |

In the sidebar, the **Vehicles** section lists every vehicle in the operation with its plate and current speed. You can toggle the vehicle layer on the map on/off.

### 5.4 Map Legend

The bottom-left corner of the map shows the legend:
- Vehicle indicators (green, yellow, grey)
- Geofence indicators (active in red, inactive in grey)

---

## 6. Alerts

### 6.1 Alert Types

The platform supports the following alert rule types:

| Type | Description |
|------|-----------|
| **SPEED** | Speed above the configured limit |
| **OFFLINE** | Vehicle with no communication for a set time |
| **GEOFENCE** | Entering or leaving a virtual fence |
| **BATTERY** | Battery level below threshold |
| **FUEL_DROP** | Sudden drop in fuel level |
| **COOLANT** | Coolant temperature above threshold |
| **RPM** | Engine RPM above threshold |

### 6.2 Alerts Page

Open the **Alerts** page from the menu. The screen shows:

**Summary cards at the top:**
- **New** (red) -- alerts not yet seen
- **Acknowledged** (yellow) -- alerts acknowledged by an operator
- **Resolved** (green) -- alerts already resolved
- **Total** (blue) -- total alerts

**Available filters:**
- Alert status
- Start and end date

### 6.3 Manage Alerts

For each alert in the table, you can:

1. **View Details** -- opens a dialog with a map and full alert information (vehicle, triggering value, position, time)
2. **Acknowledge** -- marks the alert as seen. You can add a note
3. **Resolve** -- marks the alert as resolved. You can add a note

**Bulk actions:** select multiple alerts and click **Acknowledge X selected** to acknowledge them all at once.

### 6.4 Notifications

When a new alert arrives, the platform:
- Shows a toast notification on screen with the vehicle name and alert value
- Updates the **unread** counter in the header

---

## 7. Geofences (Virtual Fences)

### 7.1 What Geofences Are

Geofences are virtual areas drawn on the map. When a vehicle enters or leaves a geofence, an alert is generated automatically. They are useful for monitoring whether vehicles stay in allowed areas or enter restricted zones.

### 7.2 Create a Geofence from the Map

1. Open the **Dashboard** (Real-Time Map)
2. Select an operation in the sidebar
3. In the **Drawing Tools** section, pick a tool:
   - **Polygon** -- draw a free-form area by clicking the vertices
   - **Rectangle** -- draw a rectangular area
   - **Circle** -- draw a circular area
4. Draw the area on the map. The **Drawing Mode** indicator appears in the top-right corner
5. Once the drawing is complete, fill in the form:
   - **Name** -- geofence name
   - **Trigger** -- when to alert:
     - **Enter** -- alert when the vehicle ENTERS the area
     - **Exit** -- alert when the vehicle LEAVES the area
     - **Both** -- alert on enter and exit
   - **Color** -- display color on the map
   - **Active hours** (optional) -- define days of the week and operating hours (Mon, Tue, Wed, Thu, Fri, Sat, Sun, with start and end time)
   - **Specific vehicles** (optional) -- apply the geofence only to selected vehicles
6. Click **Save**

### 7.3 Manage Geofences

Open the **Geofence Management** page from the menu. The screen shows:

**Summary cards:**
- **Active Geofences** -- total active geofences
- **Total** -- total registered geofences
- **Operation** -- name of the selected operation

**Available filters:**
- Search by name
- Type (polygon, circle)
- Status (active, inactive)

**Actions for each geofence:**
- **Activate/Deactivate** -- inline toggle to change status
- **Edit** -- opens a dialog to change name, trigger type, status, and color
- **Delete** -- removes the geofence (with confirmation)

To create a new geofence from the management page, click **New Geofence** -- you will be redirected to the map with the drawing tools.

---

## 8. Dashboard and Reports

### 8.1 Dashboard KPIs

The dashboard header shows the following indicators:

- **Online vehicles** -- number of vehicles with active communication
- **Offline vehicles** -- number of vehicles with no communication
- **Total vehicles** -- full fleet for the operation

### 8.2 Sidebar

The dashboard's left sidebar contains:

1. **Operation Selector** -- switch between operations
2. **Drawing Tools** -- create geofences directly on the map
3. **Layer Controls** -- toggle geofence display on the map, with counts
4. **Vehicles** -- list of vehicles with status (colored indicator), plate, and current speed. You can toggle the vehicle layer
5. **Geofence List** -- geofences registered for the selected operation

### 8.3 Devices Page

The **Devices** page also acts as a fleet health panel:

- Total registered devices
- Number online
- Number pending approval
- Last seen (Now, X min ago, X h ago)

### 8.4 Tables and Listings

All platform tables (tenants, operations, vehicles, devices, alerts, geofences) include:

- Search field
- Status filters
- Column sorting
- Pagination
- Responsive version for mobile devices (cards instead of tables)

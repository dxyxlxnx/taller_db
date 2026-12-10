/**
 * Reference constants and schema definitions matching SQL/01DataTypes.sql and SQL/02Tables.sql.
 */
export const ROLES = {
  ADMINISTRATOR: 'ADMINISTRATOR',
  MECHANIC: 'MECHANIC',
  CUSTOMER: 'CUSTOMER',
};

export const DEFAULT_ROLE_ID = 3; // CUSTOMER

export const USER_STATES = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  BLOCKED: 'BLOCKED',
  SUSPEND: 'SUSPEND',
};

export const PERMISSIONS = {
  READ: 'READ',
  READ_WRITE: 'READ_WRITE',
  MANAGE: 'MANAGE',
};

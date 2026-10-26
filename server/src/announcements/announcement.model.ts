import { Column, DataType, Model, Table } from 'sequelize-typescript';

interface AnnouncementCreation {
  kind: string;
  payload: object;
  parentId?: number | null;
  userId?: number | null;
  active?: boolean;
  expiresAt?: Date | null;
  status?: string | null;
}

@Table({
  tableName: 'announcements',
  timestamps: true,
  indexes: [
    {
      name: 'announcements_recipient_unique',
      unique: true,
      fields: ['parentId', 'userId'],
      where: { kind: 'receipt' },
    },
    {
      name: 'announcements_active_expiry',
      fields: ['expiresAt', 'id'],
      where: { active: true },
    },
  ],
})
export class Announcement extends Model<Announcement, AnnouncementCreation> {
  declare id: number;
  @Column({ type: DataType.STRING(16), allowNull: false }) kind: string;
  @Column({ type: DataType.JSONB, allowNull: false }) payload: object;
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    references: { model: 'announcements', key: 'id' },
    onDelete: 'CASCADE',
  })
  parentId: number | null;
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  })
  userId: number | null;
  @Column({ type: DataType.BOOLEAN, allowNull: false, defaultValue: false })
  active: boolean;
  @Column({ type: DataType.DATE, allowNull: true }) expiresAt: Date | null;
  @Column({ type: DataType.STRING(16), allowNull: true }) status: string | null;
  declare createdAt: Date;
  declare updatedAt: Date;
}

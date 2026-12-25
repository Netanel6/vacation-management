import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import type { NotificationType } from "../../domain/types";
import { VacationRequest } from "./VacationRequest";

@Entity("notifications")
export class Notification {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "recipient_id", type: "uuid" }) recipientId!: string;
  @Column({ name: "request_id", type: "uuid" }) requestId!: string;
  @ManyToOne(() => VacationRequest) @JoinColumn({ name: "request_id" }) request?: VacationRequest;
  @Column({ type: "enum", enum: ["REQUEST_SUBMITTED", "REQUEST_APPROVED", "REQUEST_REJECTED"], enumName: "notification_type" })
  type!: NotificationType;
  @Column({ name: "read_at", type: "timestamptz", nullable: true }) readAt!: Date | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
}

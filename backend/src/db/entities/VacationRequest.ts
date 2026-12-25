import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from "typeorm";
import type { RequestStatus } from "../../domain/types";
import { User } from "./User";

@Entity("vacation_requests")
export class VacationRequest {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "requester_id", type: "uuid" }) requesterId!: string;
  @ManyToOne(() => User) @JoinColumn({ name: "requester_id" }) requester?: User;
  @Column({ name: "start_date", type: "date" }) startDate!: string;
  @Column({ name: "end_date", type: "date" }) endDate!: string;
  @Column({ type: "varchar", length: 500, nullable: true }) reason!: string | null;
  @Column({ type: "enum", enum: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"], enumName: "request_status", default: "PENDING" })
  status!: RequestStatus;
  @Column({ name: "decision_comment", type: "varchar", length: 500, nullable: true }) decisionComment!: string | null;
  @Column({ name: "decided_by", type: "uuid", nullable: true }) decidedById!: string | null;
  @ManyToOne(() => User) @JoinColumn({ name: "decided_by" }) decidedBy?: User | null;
  @Column({ name: "decided_at", type: "timestamptz", nullable: true }) decidedAt!: Date | null;
  @VersionColumn({ type: "int" }) version!: number;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}

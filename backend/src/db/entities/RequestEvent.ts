import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import type { RequestEventType } from "../../domain/types";
import { User } from "./User";

@Entity("request_events")
export class RequestEvent {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "request_id", type: "uuid" }) requestId!: string;
  @Column({ name: "actor_id", type: "uuid" }) actorId!: string;
  @ManyToOne(() => User) @JoinColumn({ name: "actor_id" }) actor?: User;
  @Column({ type: "enum", enum: ["SUBMITTED", "EDITED", "APPROVED", "REJECTED", "CANCELLED"], enumName: "request_event_type" })
  type!: RequestEventType;
  @Column({ type: "jsonb", nullable: true }) changes!: Record<string, unknown> | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
}
